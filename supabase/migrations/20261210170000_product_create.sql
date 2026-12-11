-- The owner adds a product from the desk.
--
-- Until now the desk could only change a product that already existed. Adding
-- one needs two things the browser role did not have: the right to insert into
-- products, and the right to write the gallery rows that hang off it. Both are
-- granted here, to the owner's signed-in account only, and nothing to anon.

-- Products have always come from an import that supplied its own id. A product
-- created from the desk has no id to supply, so the table makes one.
alter table public.products alter column id set default gen_random_uuid();

-- The same column list the create form fills, so a mistaken call cannot set
-- anything else. created_at and updated_at keep their table defaults.
grant insert (
  sku, name_ar, category_slug, product_type, brand, price_egp,
  compare_price_egp, stock, compatibility, description_ar, image_url, is_active
) on public.products to authenticated;

drop policy if exists "owner creates products" on public.products;
create policy "owner creates products" on public.products
  for insert to authenticated
  with check (public.is_store_owner());

-- Gallery rows: the owner adds them when a product is created and can drop one
-- later. Reading stays public, as it already was, so the storefront shows them.
grant select, insert, delete on public.product_images to authenticated;
grant update (url, sort_order) on public.product_images to authenticated;

drop policy if exists "owner writes product images" on public.product_images;
create policy "owner writes product images" on public.product_images
  for all to authenticated
  using (public.is_store_owner())
  with check (public.is_store_owner());
