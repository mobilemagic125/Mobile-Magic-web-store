-- Product rows for the home page: bestsellers and new arrivals.
--
-- The home page had no product card at all. These two functions return the
-- rows the two new home-page sections show, in the order they are shown.
-- Safe to re-run: both replace an earlier version.

/**
 * Bestsellers, ranked by what actually sold.
 *
 * `order_items` is not readable by the shop role, so this runs as the definer
 * and returns only product rows - the same public data the shop page shows.
 * No order, customer or total ever leaves this function.
 *
 * Until the shop has real sales, `basis` is 'picks' and the row is filled with
 * one well-photographed product from each of the biggest categories, so the
 * home page never claims a ranking it cannot back.
 */
create or replace function public.home_bestsellers(p_limit integer default 8)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_limit int := greatest(1, least(coalesce(p_limit, 8), 24));
  v_skus text[] := '{}';
  v_basis text;
begin
  -- What actually sold. A cancelled order does not count.
  select coalesce(array_agg(s.sku order by s.units desc, s.sku), '{}')
    into v_skus
  from (
    select i.sku, sum(i.quantity)::int as units
    from public.order_items i
    join public.orders o on o.id = i.order_id
    join public.products p on p.sku = i.sku
    where o.status <> 'canceled'
      and p.is_active
      and coalesce(p.price_egp, 0) > 0
      and coalesce(p.stock, 0) > 0
    group by i.sku
    order by units desc, i.sku
    limit v_limit
  ) s;

  v_basis := case when coalesce(array_length(v_skus, 1), 0) > 0 then 'sales' else 'picks' end;

  -- Nothing sold yet: one product per category, biggest categories first.
  if coalesce(array_length(v_skus, 1), 0) < v_limit then
    v_skus := v_skus || array(
      select pick.sku
      from (
        select distinct on (p.category_slug)
          p.sku,
          p.category_slug,
          (select count(*) from public.product_images pi where pi.product_id = p.id) as gallery
        from public.products p
        where p.is_active
          and p.image_url is not null
          and coalesce(p.price_egp, 0) > 0
          and coalesce(p.stock, 0) > 0
          and not (p.sku = any (v_skus))
        order by p.category_slug, gallery desc, p.price_egp desc, p.sku
      ) pick
      order by (
        select count(*)
        from public.products c
        where c.category_slug = pick.category_slug and c.is_active
      ) desc, pick.category_slug
      limit v_limit - coalesce(array_length(v_skus, 1), 0)
    );
  end if;

  return jsonb_build_object(
    'basis', v_basis,
    'items', coalesce((
      select jsonb_agg(public.product_json(p) order by u.ord)
      from unnest(v_skus) with ordinality as u(sku, ord)
      join public.products p on p.sku = u.sku
    ), '[]'::jsonb)
  );
end;
$$;

/** Newest products in the shop, newest first. */
create or replace function public.home_new_arrivals(p_limit integer default 8)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  select jsonb_build_object(
    'basis', 'newest',
    'items', coalesce((
      select jsonb_agg(public.product_json(p) order by p.created_at desc, p.sku desc)
      from (
        select *
        from public.products
        where is_active
          and image_url is not null
          and coalesce(price_egp, 0) > 0
          and coalesce(stock, 0) > 0
        order by created_at desc, sku desc
        limit greatest(1, least(coalesce(p_limit, 8), 24))
      ) p
    ), '[]'::jsonb)
  );
$$;

grant execute on function public.home_bestsellers(integer) to anon, authenticated;
grant execute on function public.home_new_arrivals(integer) to anon, authenticated;
