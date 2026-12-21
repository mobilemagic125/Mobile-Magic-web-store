-- Take the desk's functions and log tables away from the browser role.
--
-- Every desk_* function checks is_store_owner() before it does anything, but
-- revoking EXECUTE from PUBLIC on Supabase does not remove the default grant to
-- `anon` and `authenticated`, so an anonymous caller could still invoke them and
-- read the "not allowed" error back. That is one line of defence where the
-- design wants two. desk_bulk_scope was the exception: it had no check at all
-- and answered anonymous callers with product ids and SKUs, hidden rows
-- included.
--
-- Nothing here changes what the signed-in owner can do: every grant to
-- `authenticated` stays, and every policy on these tables already names
-- `authenticated` only.

do $$
declare
  v_fn regprocedure;
begin
  for v_fn in
    select p.oid::regprocedure
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and (p.proname like 'desk\_%' or p.proname = 'search_products_admin')
  loop
    execute format('revoke all on function %s from anon', v_fn);
    execute format('revoke all on function %s from public', v_fn);
    execute format('grant execute on function %s to authenticated', v_fn);
  end loop;
end $$;

-- desk_bulk_scope answers with the rows a batch covers. It was the one desk
-- function without the owner check; it now refuses like the rest.
create or replace function public.desk_bulk_scope(p_query text, p_gap text, p_skus text[])
returns table (id uuid, sku text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_store_owner() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  return query
  select p.id, p.sku
  from public.products p
  where case
    when p_skus is not null then p.sku = any(p_skus)
    else (
      (
        public.normalize_ar(coalesce(p_query, '')) = ''
        or public.normalize_ar(p.name_ar) like '%' || public.normalize_ar(p_query) || '%'
        or public.normalize_ar(p.sku) like '%' || public.normalize_ar(p_query) || '%'
        or public.normalize_ar(p.brand) like '%' || public.normalize_ar(p_query) || '%'
        or public.normalize_ar(p.product_type) like '%' || public.normalize_ar(p_query) || '%'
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
    )
  end;
end;
$$;

revoke all on function public.desk_bulk_scope(text, text, text[]) from anon;
revoke all on function public.desk_bulk_scope(text, text, text[]) from public;
grant execute on function public.desk_bulk_scope(text, text, text[]) to authenticated;

-- Table privileges. Row level security already refused these to anonymous
-- callers, but the grant should not be sitting there either: a future policy
-- mistake must not be enough to let the shop's categories or its change logs be
-- written or read from a browser.
revoke insert, update, delete on public.categories from anon;
revoke insert, update, delete on public.shipping_rates from anon;
revoke select on public.order_edits from anon;
revoke select on public.product_changes from anon;
revoke select on public.store_admins from anon;
