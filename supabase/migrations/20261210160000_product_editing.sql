-- The owner edits products from the desk: stock, price, name, description,
-- image and visibility. Everything is gated on the owner's email at the
-- database, so the public API keeps refusing every write, and every change is
-- recorded with who did it and when.
--
-- Orders are untouched by this: an order keeps the price and the name it was
-- recorded with in `order_items`, so changing a price later never rewrites
-- history.

-- Field level history replaces the stock-only table from the previous step.
drop trigger if exists products_log_stock_change on public.products;
drop function if exists public.log_stock_change();
drop table if exists public.stock_changes;

create table if not exists public.product_changes (
  id bigserial primary key,
  sku text not null,
  name_snapshot text,
  field text not null,
  old_value text,
  new_value text,
  changed_by text,
  changed_at timestamptz not null default now()
);

alter table public.product_changes enable row level security;
grant select on public.product_changes to authenticated;

drop policy if exists "owner reads product changes" on public.product_changes;
create policy "owner reads product changes" on public.product_changes
  for select to authenticated
  using (public.is_store_owner());

create index if not exists product_changes_sku_idx
  on public.product_changes (sku, changed_at desc);
create index if not exists product_changes_time_idx
  on public.product_changes (changed_at desc);

create or replace function public.log_product_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  -- An order or a cancel writes through the service role and has no user;
  -- a change from the desk carries the owner's email.
  v_by text := coalesce(nullif(auth.jwt() ->> 'email', ''), 'system');
begin
  if new.name_ar is distinct from old.name_ar then
    insert into public.product_changes (sku, name_snapshot, field, old_value, new_value, changed_by)
    values (new.sku, new.name_ar, 'name', old.name_ar, new.name_ar, v_by);
  end if;

  if new.price_egp is distinct from old.price_egp then
    insert into public.product_changes (sku, name_snapshot, field, old_value, new_value, changed_by)
    values (new.sku, new.name_ar, 'price', old.price_egp::text, new.price_egp::text, v_by);
  end if;

  if new.stock is distinct from old.stock then
    insert into public.product_changes (sku, name_snapshot, field, old_value, new_value, changed_by)
    values (new.sku, new.name_ar, 'stock', old.stock::text, new.stock::text, v_by);
  end if;

  if new.description_ar is distinct from old.description_ar then
    insert into public.product_changes (sku, name_snapshot, field, old_value, new_value, changed_by)
    values (new.sku, new.name_ar, 'description', left(old.description_ar, 200), left(new.description_ar, 200), v_by);
  end if;

  if new.image_url is distinct from old.image_url then
    insert into public.product_changes (sku, name_snapshot, field, old_value, new_value, changed_by)
    values (new.sku, new.name_ar, 'image', left(old.image_url, 200), left(new.image_url, 200), v_by);
  end if;

  if new.is_active is distinct from old.is_active then
    insert into public.product_changes (sku, name_snapshot, field, old_value, new_value, changed_by)
    values (
      new.sku, new.name_ar, 'visibility',
      case when old.is_active then 'active' else 'hidden' end,
      case when new.is_active then 'active' else 'hidden' end,
      v_by);
  end if;

  return new;
end;
$$;

drop trigger if exists products_log_changes on public.products;
create trigger products_log_changes
  after update on public.products
  for each row execute function public.log_product_changes();

-- What the desk is allowed to change, and nothing else: not the sku, not the
-- brand, not the category. The table level grants that ship with the project
-- allow every column, so they are taken away first.
revoke insert, update, delete, truncate on public.products from anon, authenticated;
grant update (stock, price_egp, name_ar, description_ar, image_url, is_active)
  on public.products to authenticated;

-- The owner sees hidden products too: without this, the row he just hid drops
-- out of his own read policy and the database refuses the update that hides it.
drop policy if exists "owner reads every product" on public.products;
create policy "owner reads every product" on public.products
  for select to authenticated
  using (public.is_store_owner());

create or replace function public.validate_product_edit()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if btrim(coalesce(new.name_ar, '')) = '' then
    raise exception 'product name cannot be empty' using errcode = 'P0001';
  end if;
  if new.price_egp is not null and new.price_egp < 0 then
    raise exception 'price cannot be negative' using errcode = 'P0001';
  end if;
  if coalesce(new.stock, 0) < 0 then
    raise exception 'stock cannot be negative' using errcode = 'P0001';
  end if;
  if coalesce(new.image_url, '') <> '' and new.image_url !~* '^https?://' then
    raise exception 'image must be a URL' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists products_validate_edit on public.products;
create trigger products_validate_edit
  before insert or update on public.products
  for each row execute function public.validate_product_edit();

-- Search for the desk: name, sku, brand or type, Arabic folded, partial words.
-- Hidden products are included, marked, and sorted after the visible ones, so
-- the owner can find one he hid earlier and bring it back.
drop function if exists public.search_products_admin(text, int);

create or replace function public.search_products_admin(p_query text, p_limit int default 30)
returns table (
  sku text,
  name_ar text,
  brand text,
  product_type text,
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
  select p.sku, p.name_ar, p.brand, p.product_type, p.category_slug,
         coalesce(p.stock, 0), p.price_egp, p.image_url, p.description_ar,
         coalesce(p.is_active, true)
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

-- The numbers at the top of the desk. "Today" is today in Cairo, not UTC.
drop function if exists public.stock_overview();

create or replace function public.desk_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v jsonb;
  v_today date := (now() at time zone 'Africa/Cairo')::date;
begin
  if not public.is_store_owner() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'today_orders', count(*) filter (
      where (o.created_at at time zone 'Africa/Cairo')::date = v_today),
    'today_value', coalesce(sum(o.total_egp) filter (
      where (o.created_at at time zone 'Africa/Cairo')::date = v_today
        and o.status <> 'canceled'), 0),
    'pending_orders', count(*) filter (where o.status = 'pending'),
    'total_orders', count(*),
    'zero_stock', (select count(*) from public.products
                    where is_active and coalesce(stock, 0) = 0),
    'low_stock', (select count(*) from public.products
                   where is_active and coalesce(stock, 0) between 1 and 5),
    'low_threshold', 5
  )
  into v
  from public.orders o;

  return v;
end;
$$;

revoke all on function public.desk_summary() from public;
grant execute on function public.desk_summary() to authenticated;

-- The owner may upload product photos into the public bucket. Nobody else can.
drop policy if exists "owner uploads product images" on storage.objects;
create policy "owner uploads product images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_store_owner());

drop policy if exists "owner updates product images" on storage.objects;
create policy "owner updates product images" on storage.objects
  for update to authenticated
  using (bucket_id = 'product-images' and public.is_store_owner())
  with check (bucket_id = 'product-images' and public.is_store_owner());
