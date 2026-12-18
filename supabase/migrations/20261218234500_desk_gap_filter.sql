-- The desk can narrow the product list to the rows that need work, and shows
-- how many are left of each kind. The owner runs this from his phone, between
-- customers, so the count has to be visible without opening rows.
--
-- Definitions, so the numbers mean the same thing in the list and in the shop:
--   no_image   no cover AND no gallery photo. A row with an empty cover but a
--              gallery photo is not missing an image: the storefront shows the
--              first gallery photo as its cover.
--   no_brand / no_compat / no_desc   null or blank, treated the same.
--   price_le_1 a real price of 1 EGP or less, i.e. a placeholder that got
--              through, not a missing price.

create or replace function public.desk_product_gaps()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v jsonb;
begin
  if not public.is_store_owner() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'total', count(*),
    'no_image', count(*) filter (
      where coalesce(btrim(p.image_url), '') = ''
        and not exists (
          select 1 from public.product_images pi
          where pi.product_id = p.id and coalesce(btrim(pi.url), '') <> ''
        )
    ),
    'no_brand', count(*) filter (where coalesce(btrim(p.brand), '') = ''),
    'no_compat', count(*) filter (where coalesce(btrim(p.compatibility), '') = ''),
    'no_desc', count(*) filter (where coalesce(btrim(p.description_ar), '') = ''),
    'price_le_1', count(*) filter (where p.price_egp is not null and p.price_egp <= 1)
  ) into v
  from public.products p
  where p.is_active is not false;

  return v;
end;
$$;

revoke all on function public.desk_product_gaps() from public;
grant execute on function public.desk_product_gaps() to authenticated;

-- The list itself can be narrowed by the same definition. p_gap keeps its
-- default so a call that does not name it still answers.
drop function if exists public.search_products_admin(text, int);

create or replace function public.search_products_admin(
  p_query text,
  p_limit int default 30,
  p_gap text default null
)
returns table (
  sku text,
  name_ar text,
  brand text,
  product_type text,
  compatibility text,
  category_slug text,
  stock int,
  price_egp numeric,
  image_url text,
  description_ar text,
  is_active boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_term text := public.normalize_ar(p_query);
begin
  if not public.is_store_owner() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  return query
  select p.sku, p.name_ar, p.brand, p.product_type, p.compatibility,
         p.category_slug, coalesce(p.stock, 0), p.price_egp, p.image_url,
         p.description_ar, coalesce(p.is_active, true)
  from public.products p
  where (
      v_term = ''
      or public.normalize_ar(p.name_ar) like '%' || v_term || '%'
      or public.normalize_ar(p.sku) like '%' || v_term || '%'
      or public.normalize_ar(p.brand) like '%' || v_term || '%'
      or public.normalize_ar(p.product_type) like '%' || v_term || '%'
    )
    and case p_gap
      when 'no_image' then coalesce(btrim(p.image_url), '') = ''
        and not exists (
          select 1 from public.product_images pi
          where pi.product_id = p.id and coalesce(btrim(pi.url), '') <> ''
        )
      when 'no_brand' then coalesce(btrim(p.brand), '') = ''
      when 'no_compat' then coalesce(btrim(p.compatibility), '') = ''
      when 'no_desc' then coalesce(btrim(p.description_ar), '') = ''
      when 'price_le_1' then p.price_egp is not null and p.price_egp <= 1
      else true
    end
  order by
    case when public.normalize_ar(p.sku) = v_term then 0 else 1 end,
    case when coalesce(p.is_active, true) then 0 else 1 end,
    coalesce(p.stock, 0) asc,
    p.name_ar asc
  limit greatest(1, least(coalesce(p_limit, 30), 100));
end;
$$;

revoke all on function public.search_products_admin(text, int, text) from public;
grant execute on function public.search_products_admin(text, int, text) to authenticated;
