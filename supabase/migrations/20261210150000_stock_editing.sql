-- Stock editing on the owner's desk.
--
-- The owner can search the catalog, see what is low or finished, and set a new
-- stock number. The browser role gets UPDATE on the `stock` column only, and
-- only through a policy that checks the owner's email, so prices and names stay
-- out of reach. Every stock movement (a sale, a cancel, a manual correction)
-- lands in `stock_changes` with who did it and when.

-- Arabic spelling varies (hamza, taa marbuta, yaa). Fold it before matching so
-- "انكر" finds "أنكر" and partial words find their products.
create or replace function public.normalize_ar(p text)
returns text
language sql
immutable
as $$
  select btrim(
    regexp_replace(
      translate(lower(coalesce(p, '')), 'أإآةى', 'ااهيم'),
      '\s+', ' ', 'g'
    )
  );
$$;

-- Stock can never go negative, whatever path changes it.
alter table public.products
  drop constraint if exists products_stock_non_negative;
alter table public.products
  add constraint products_stock_non_negative check (stock is null or stock >= 0);

-- The desk may only change the stock column.
grant update (stock) on public.products to authenticated;

drop policy if exists "owner updates product stock" on public.products;
create policy "owner updates product stock" on public.products
  for update to authenticated
  using (public.is_store_owner())
  with check (public.is_store_owner());

-- Who changed what, and when.
create table if not exists public.stock_changes (
  id bigserial primary key,
  sku text not null,
  name_snapshot text,
  old_stock int,
  new_stock int,
  changed_by text,
  changed_at timestamptz not null default now()
);

alter table public.stock_changes enable row level security;
grant select on public.stock_changes to authenticated;

drop policy if exists "owner reads stock changes" on public.stock_changes;
create policy "owner reads stock changes" on public.stock_changes
  for select to authenticated
  using (public.is_store_owner());

create index if not exists stock_changes_sku_idx on public.stock_changes (sku, changed_at desc);

create or replace function public.log_stock_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.stock is distinct from old.stock then
    insert into public.stock_changes (sku, name_snapshot, old_stock, new_stock, changed_by)
    values (
      new.sku,
      new.name_ar,
      old.stock,
      new.stock,
      -- An order or a cancel comes through the service role and has no user;
      -- a change from the desk carries the owner's email.
      coalesce(nullif(auth.jwt() ->> 'email', ''), 'system')
    );
  end if;
  return new;
end;
$$;

drop trigger if exists products_log_stock_change on public.products;
create trigger products_log_stock_change
  after update on public.products
  for each row execute function public.log_stock_change();

-- Search for the desk: name, sku, brand or type, Arabic folded, partial words.
create or replace function public.search_products_admin(p_query text, p_limit int default 30)
returns table (
  sku text,
  name_ar text,
  brand text,
  product_type text,
  category_slug text,
  stock int,
  price_egp numeric,
  image_url text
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
         coalesce(p.stock, 0), p.price_egp, p.image_url
  from public.products p
  where p.is_active
    and (
      v_term = ''
      or public.normalize_ar(p.name_ar) like '%' || v_term || '%'
      or public.normalize_ar(p.sku) like '%' || v_term || '%'
      or public.normalize_ar(p.brand) like '%' || v_term || '%'
      or public.normalize_ar(p.product_type) like '%' || v_term || '%'
    )
  order by
    case when public.normalize_ar(p.sku) = v_term then 0 else 1 end,
    coalesce(p.stock, 0) asc,
    p.name_ar asc
  limit greatest(1, least(coalesce(p_limit, 30), 100));
end;
$$;

revoke all on function public.search_products_admin(text, int) from public;
grant execute on function public.search_products_admin(text, int) to authenticated;

-- Counts for the desk: how much is finished and how much is running out.
create or replace function public.stock_overview()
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
    'zero', count(*) filter (where coalesce(stock, 0) = 0),
    'low', count(*) filter (where coalesce(stock, 0) > 0 and coalesce(stock, 0) <= 5),
    'low_threshold', 5
  )
  into v
  from public.products
  where is_active;

  return v;
end;
$$;

revoke all on function public.stock_overview() from public;
grant execute on function public.stock_overview() to authenticated;
