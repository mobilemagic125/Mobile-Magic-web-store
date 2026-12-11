-- The owner deletes a product he typed by mistake.
--
-- Hiding is the normal way to retire a product, and it stays the default. This
-- adds the harder action for a row that should never have existed: the product
-- row and its gallery rows go. Past orders are untouched, because each order
-- line carries its own copy of the product name and price.

grant delete on public.products to authenticated;

drop policy if exists "owner deletes products" on public.products;
create policy "owner deletes products" on public.products
  for delete to authenticated
  using (public.is_store_owner());
