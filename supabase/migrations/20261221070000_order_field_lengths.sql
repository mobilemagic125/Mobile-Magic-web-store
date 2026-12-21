-- The order columns get the same limits the checkout enforces.
--
-- The place-order function already refuses anything longer than a person types
-- (name 80, phone 20, governorate 40, address 300, notes 500), but the desk
-- writes the same columns through desk_update_order, and any future writer
-- would too. A check constraint is the line that holds whoever writes, so a
-- single oversized request can never put megabytes into an order row and into
-- the alert email that follows it.

alter table public.orders
  drop constraint if exists orders_customer_name_len,
  drop constraint if exists orders_customer_phone_len,
  drop constraint if exists orders_alt_phone_len,
  drop constraint if exists orders_governorate_len,
  drop constraint if exists orders_address_len,
  drop constraint if exists orders_notes_len;

alter table public.orders
  add constraint orders_customer_name_len check (char_length(coalesce(customer_name, '')) <= 80),
  add constraint orders_customer_phone_len check (char_length(coalesce(customer_phone, '')) <= 20),
  add constraint orders_alt_phone_len check (char_length(coalesce(alt_phone, '')) <= 20),
  add constraint orders_governorate_len check (char_length(coalesce(governorate, '')) <= 40),
  add constraint orders_address_len check (char_length(coalesce(address, '')) <= 300),
  add constraint orders_notes_len check (char_length(coalesce(notes, '')) <= 500);
