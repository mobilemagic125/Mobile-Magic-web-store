-- Bestsellers: only claim a customer ranking once the shop has real orders.
--
-- The first version switched to basis='sales' as soon as a single non-cancelled
-- order existed, and then filled the rest of the row with category picks. One
-- test order was therefore enough to put "most bought by our customers" on the
-- home page, and most of the row was not sales at all.
--
-- Now the row claims sales only with at least 10 non-cancelled orders and 30
-- units sold across them, and in that case it shows sold products only. Below
-- the threshold it returns the neutral pick row. Safe to re-run.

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
  v_basis text := 'picks';
  v_orders int := 0;
  v_units int := 0;
begin
  -- A "most bought" claim needs a real history behind it. One or two orders is
  -- noise, not a ranking, so the row only claims sales once the shop has at
  -- least 10 non-cancelled orders and 30 units sold.
  select count(distinct o.id), coalesce(sum(i.quantity), 0)::int
    into v_orders, v_units
  from public.order_items i
  join public.orders o on o.id = i.order_id
  where o.status <> 'canceled';

  if v_orders >= 10 and v_units >= 30 then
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
    if coalesce(array_length(v_skus, 1), 0) > 0 then
      v_basis := 'sales';
    end if;
  end if;

  -- Nothing to rank yet: one well-photographed product per category, biggest
  -- categories first. No pick is ever mixed into a sales row.
  if v_basis = 'picks' then
    v_skus := array(
      select pick.sku
      from (
        select distinct on (p.category_slug)
          p.sku,
          p.category_slug,
          (select count(*) from public.product_images pi where pi.product_id = p.id) as gallery
        from public.products p
        where p.is_active
          and coalesce(p.price_egp, 0) > 0
          and coalesce(p.stock, 0) > 0
        order by p.category_slug, gallery desc, p.price_egp desc, p.sku
      ) pick
      order by (
        select count(*) from public.products c
        where c.category_slug = pick.category_slug and c.is_active
      ) desc, pick.category_slug
      limit v_limit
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
end $$;
