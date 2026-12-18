-- The edit sheet gains the three fields the create form already has: brand,
-- type and compatibility. The create path could always write them; the edit
-- path could not, because the update grant on products named only stock,
-- price, name, description, image and visibility.
--
-- Nothing else changes: the same trigger validates, the same change log
-- records what moved, and the column list stays closed so a mistaken call
-- cannot touch the sku, the category or the prices of past orders.

grant update (brand, product_type, compatibility) on public.products to authenticated;

-- The desk's search returns the row the editor opens with, so compatibility has
-- to travel with it. Without this the edit sheet would open with an empty box
-- and saving it would wipe a value that was there.
drop function if exists public.search_products_admin(text, int);

create or replace function public.search_products_admin(p_query text, p_limit int default 30)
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
  where v_term = ''
     or public.normalize_ar(p.name_ar) like '%' || v_term || '%'
     or public.normalize_ar(p.sku) like '%' || v_term || '%'
     or public.normalize_ar(p.brand) like '%' || v_term || '%'
     or public.normalize_ar(p.product_type) like '%' || v_term || '%'
  order by
    case when public.normalize_ar(p.sku) = v_term then 0 else 1 end,
    case when coalesce(p.is_active, true) then 0 else 1 end,
    coalesce(p.stock, 0) asc,
    p.name_ar asc
  limit greatest(1, least(coalesce(p_limit, 30), 100));
end;
$$;

revoke all on function public.search_products_admin(text, int) from public;
grant execute on function public.search_products_admin(text, int) to authenticated;
