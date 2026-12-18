-- A new order has to reach the desk by itself.
--
-- The page subscribes to inserts on `orders`, so a new order shows up as a
-- toast, a chime and a count on the الطلبات tab without anyone pressing تحديث.
-- Realtime only sends the rows the signed-in owner is allowed to read, which is
-- the same policy the desk reads through.

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'orders'
  ) then
    execute 'alter publication supabase_realtime add table public.orders';
  end if;
end $$;
