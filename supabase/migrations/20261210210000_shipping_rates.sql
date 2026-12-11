-- Shipping by governorate.
--
-- The shop stopped offering free delivery over 500 EGP: shipping is priced per
-- governorate according to the courier's rates. Those rates are the owner's
-- numbers, so they live here as data he edits from the desk, never as constants
-- in the code.
--
-- A governorate with no fee is a real state, not a zero: fee_egp stays null and
-- the shop tells the customer the shipping will be confirmed with the shop
-- instead of quietly charging nothing.

create table if not exists public.shipping_rates (
  governorate_id text primary key,
  fee_egp numeric(10, 2),
  eta_text text,
  is_active boolean not null default true,
  updated_at timestamptz not null default now(),
  constraint shipping_rates_fee_not_negative check (fee_egp is null or fee_egp >= 0)
);

alter table public.shipping_rates enable row level security;

-- The shop reads the rates to price a cart; anyone can read, only the owner writes.
drop policy if exists "anyone reads shipping rates" on public.shipping_rates;
create policy "anyone reads shipping rates" on public.shipping_rates
  for select to anon, authenticated
  using (true);

drop policy if exists "owner writes shipping rates" on public.shipping_rates;
create policy "owner writes shipping rates" on public.shipping_rates
  for insert to authenticated
  with check (public.is_store_owner());

drop policy if exists "owner updates shipping rates" on public.shipping_rates;
create policy "owner updates shipping rates" on public.shipping_rates
  for update to authenticated
  using (public.is_store_owner())
  with check (public.is_store_owner());

drop policy if exists "owner deletes shipping rates" on public.shipping_rates;
create policy "owner deletes shipping rates" on public.shipping_rates
  for delete to authenticated
  using (public.is_store_owner());

grant select on public.shipping_rates to anon, authenticated;
grant insert, update, delete on public.shipping_rates to authenticated;

-- Seed one row per governorate the shop already lists, with the delivery
-- estimate it already publishes and NO fee. No number is invented here: every
-- fee stays empty until the owner types the courier's price.
insert into public.shipping_rates (governorate_id, eta_text)
values
  ('cairo', '24 - 48 ساعة'),
  ('giza', '24 - 48 ساعة'),
  ('alex', '2 - 3 أيام عمل'),
  ('qalyubia', '2 - 3 أيام عمل'),
  ('dakahlia', '2 - 3 أيام عمل'),
  ('sharqia', '2 - 3 أيام عمل'),
  ('gharbia', '2 - 3 أيام عمل'),
  ('monufia', '2 - 3 أيام عمل'),
  ('beheira', '2 - 3 أيام عمل'),
  ('kafr-el-sheikh', '2 - 4 أيام عمل'),
  ('damietta', '2 - 4 أيام عمل'),
  ('ismailia', '2 - 4 أيام عمل'),
  ('port-said', '2 - 4 أيام عمل'),
  ('suez', '2 - 4 أيام عمل'),
  ('fayoum', '3 - 4 أيام عمل'),
  ('beni-suef', '3 - 4 أيام عمل'),
  ('minya', '3 - 4 أيام عمل'),
  ('asyut', '3 - 4 أيام عمل'),
  ('sohag', '3 - 5 أيام عمل'),
  ('qena', '3 - 5 أيام عمل'),
  ('luxor', '3 - 5 أيام عمل'),
  ('aswan', '3 - 5 أيام عمل'),
  ('red-sea', '3 - 5 أيام عمل'),
  ('matrouh', '3 - 5 أيام عمل'),
  ('sinai', '3 - 5 أيام عمل'),
  ('new-valley', '4 - 5 أيام عمل')
on conflict (governorate_id) do nothing;
