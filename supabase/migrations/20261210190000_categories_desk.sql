-- The owner keeps his own list of categories.
--
-- Until now the categories came from the import and only the shop read them.
-- This lets him add one, rename it, move it up or down in the shop's nav, and
-- hide one he no longer sells without deleting the products inside it.

alter table public.categories
  add column if not exists is_hidden boolean not null default false;

grant select on public.categories to anon, authenticated;
grant insert (slug, name_ar, sort_order, is_hidden) on public.categories to authenticated;
grant update (name_ar, sort_order, is_hidden) on public.categories to authenticated;
grant delete on public.categories to authenticated;

drop policy if exists "owner writes categories" on public.categories;
create policy "owner writes categories" on public.categories
  for all to authenticated
  using (public.is_store_owner())
  with check (public.is_store_owner());

-- A category the shop hides stays out of the nav and out of the category list,
-- but its products keep their category_slug, so unhiding brings them back.
comment on column public.categories.is_hidden is
  'Hidden from the shop nav and filters; products keep their slug.';
