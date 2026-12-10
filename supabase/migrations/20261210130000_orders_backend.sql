-- Orders backend: server-side order recording and the owner's order desk.
--
-- The browser never writes an order. The `place-order` edge function validates
-- the cart against `products` and inserts with the service role key. The only
-- thing a signed-in visitor may do here is the shop owner reading orders and
-- moving an order's status.

-- A retried checkout must not create a second order.
alter table public.orders add column if not exists client_token text;
create unique index if not exists orders_client_token_key
  on public.orders (client_token)
  where client_token is not null;

-- Who may see the order desk. Not readable by anon or by other signed-in users:
-- RLS is on and there is no policy at all.
create table if not exists public.store_admins (
  email text primary key,
  created_at timestamptz not null default now()
);
alter table public.store_admins enable row level security;

insert into public.store_admins (email)
values ('mahmoudslamaai1@gmail.com')
on conflict (email) do nothing;

-- Security definer so the policies can read store_admins without granting access to it.
create or replace function public.is_store_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.store_admins a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

revoke all on function public.is_store_owner() from public;
grant execute on function public.is_store_owner() to authenticated;

drop policy if exists "owner reads orders" on public.orders;
create policy "owner reads orders" on public.orders
  for select to authenticated
  using (public.is_store_owner());

drop policy if exists "owner updates order status" on public.orders;
create policy "owner updates order status" on public.orders
  for update to authenticated
  using (public.is_store_owner())
  with check (public.is_store_owner());

drop policy if exists "owner reads order items" on public.order_items;
create policy "owner reads order items" on public.order_items
  for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_items.order_id));

-- Table privileges. The browser role gets read on both tables and update on the
-- status column only; nothing is granted to anon.
grant select on public.orders to authenticated;
grant select on public.order_items to authenticated;
grant update (status) on public.orders to authenticated;

-- Only the status can be changed from the order desk. Everything else on an
-- order is what the customer actually submitted.
create or replace function public.orders_lock_fields()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.id is distinct from old.id
     or new.reference is distinct from old.reference
     or new.payment_method is distinct from old.payment_method
     or new.customer_name is distinct from old.customer_name
     or new.customer_phone is distinct from old.customer_phone
     or new.alt_phone is distinct from old.alt_phone
     or new.governorate is distinct from old.governorate
     or new.address is distinct from old.address
     or new.notes is distinct from old.notes
     or new.subtotal_egp is distinct from old.subtotal_egp
     or new.shipping_egp is distinct from old.shipping_egp
     or new.total_egp is distinct from old.total_egp
     or new.created_at is distinct from old.created_at
     or new.client_token is distinct from old.client_token then
    raise exception 'only the order status can be changed';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists orders_lock_fields on public.orders;
create trigger orders_lock_fields
  before update on public.orders
  for each row execute function public.orders_lock_fields();
