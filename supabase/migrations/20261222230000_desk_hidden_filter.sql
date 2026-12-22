-- Hiding a product takes it out of the storefront, but the desk could only
-- reach a hidden row by searching for it: no count, no filter, and a batch
-- edit run from that view would have covered every row. This gives hidden
-- rows the same slice every other filter has.

create or replace function public.desk_product_gaps()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v jsonb;
begin
  if not public.is_store_owner() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'total', count(*) filter (where p.is_active is not false),
    'hidden', count(*) filter (where p.is_active is false),
    'no_image', count(*) filter (
      where p.is_active is not false and coalesce(btrim(p.image_url), '') = ''
        and not exists (select 1 from public.product_images pi
                        where pi.product_id = p.id and coalesce(btrim(pi.url), '') <> '')),
    'no_brand', count(*) filter (where p.is_active is not false and coalesce(btrim(p.brand), '') = ''),
    'no_compat', count(*) filter (where p.is_active is not false and coalesce(btrim(p.compatibility), '') = ''),
    'no_desc', count(*) filter (where p.is_active is not false and coalesce(btrim(p.description_ar), '') = ''),
    'price_le_1', count(*) filter (where p.is_active is not false and p.price_egp is not null and p.price_egp <= 1)
  ) into v from public.products p;
  return v;
end $$;

revoke all on function public.desk_product_gaps() from public;
grant execute on function public.desk_product_gaps() to authenticated;

create or replace function public.search_products_admin(p_query text, p_limit int default 30, p_gap text default null)
returns table (sku text, name_ar text, brand text, product_type text, compatibility text,
               category_slug text, stock int, price_egp numeric, image_url text, description_ar text, is_active boolean)
language plpgsql stable security definer set search_path = public as $$
declare v_term text := public.normalize_ar(p_query);
begin
  if not public.is_store_owner() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
  select p.sku, p.name_ar, p.brand, p.product_type, p.compatibility, p.category_slug,
         coalesce(p.stock, 0), p.price_egp, p.image_url, p.description_ar, coalesce(p.is_active, true)
  from public.products p
  where (v_term = ''
      or public.normalize_ar(p.name_ar) like '%' || v_term || '%'
      or public.normalize_ar(p.sku) like '%' || v_term || '%'
      or public.normalize_ar(p.brand) like '%' || v_term || '%'
      or public.normalize_ar(p.product_type) like '%' || v_term || '%')
    and case p_gap
      when 'hidden' then p.is_active is false
      when 'no_image' then coalesce(btrim(p.image_url), '') = ''
        and not exists (select 1 from public.product_images pi
                        where pi.product_id = p.id and coalesce(btrim(pi.url), '') <> '')
      when 'no_brand' then coalesce(btrim(p.brand), '') = ''
      when 'no_compat' then coalesce(btrim(p.compatibility), '') = ''
      when 'no_desc' then coalesce(btrim(p.description_ar), '') = ''
      when 'price_le_1' then p.price_egp is not null and p.price_egp <= 1
      else true end
  order by case when public.normalize_ar(p.sku) = v_term then 0 else 1 end,
           case when coalesce(p.is_active, true) then 0 else 1 end,
           coalesce(p.stock, 0) asc, p.name_ar asc
  limit greatest(1, least(coalesce(p_limit, 30), 100));
end $$;

revoke all on function public.search_products_admin(text, int, text) from public;
grant execute on function public.search_products_admin(text, int, text) to authenticated;

create or replace function public.desk_bulk_scope(p_query text, p_gap text, p_skus text[])
returns table (id uuid, sku text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_store_owner() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
  select p.id, p.sku from public.products p
  where case
    when p_skus is not null then p.sku = any(p_skus)
    else ((
      public.normalize_ar(coalesce(p_query, '')) = ''
      or public.normalize_ar(p.name_ar) like '%' || public.normalize_ar(p_query) || '%'
      or public.normalize_ar(p.sku) like '%' || public.normalize_ar(p_query) || '%'
      or public.normalize_ar(p.brand) like '%' || public.normalize_ar(p_query) || '%'
      or public.normalize_ar(p.product_type) like '%' || public.normalize_ar(p_query) || '%')
      and case p_gap
        when 'hidden' then p.is_active is false
        when 'no_image' then coalesce(btrim(p.image_url), '') = ''
          and not exists (select 1 from public.product_images pi
                          where pi.product_id = p.id and coalesce(btrim(pi.url), '') <> '')
        when 'no_brand' then coalesce(btrim(p.brand), '') = ''
        when 'no_compat' then coalesce(btrim(p.compatibility), '') = ''
        when 'no_desc' then coalesce(btrim(p.description_ar), '') = ''
        when 'price_le_1' then p.price_egp is not null and p.price_egp <= 1
        else true end)
  end;
end $$;

revoke all on function public.desk_bulk_scope(text, text, text[]) from anon;
revoke all on function public.desk_bulk_scope(text, text, text[]) from public;
grant execute on function public.desk_bulk_scope(text, text, text[]) to authenticated;
