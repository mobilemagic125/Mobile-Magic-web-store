-- Indexes the storefront catalog queries rely on.
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: every statement is guarded with IF NOT EXISTS.

create extension if not exists pg_trgm;

-- Shop list: active rows filtered by category, then ordered/filtered by price.
create index if not exists products_active_category_price_idx
  on public.products (is_active, category_slug, price_egp);

-- Price sorting and price range filters across the whole catalog.
create index if not exists products_active_price_idx
  on public.products (price_egp)
  where is_active;

-- Deals rail: only rows that carry a compare price.
create index if not exists products_compare_price_idx
  on public.products (compare_price_egp desc)
  where is_active and compare_price_egp is not null;

-- Search: ILIKE '%term%' on the three searched text columns. The trigram GIN
-- indexes let Postgres answer that with a bitmap OR instead of a full scan.
create index if not exists products_name_ar_trgm_idx
  on public.products using gin (name_ar gin_trgm_ops);
create index if not exists products_brand_trgm_idx
  on public.products using gin (brand gin_trgm_ops);
create index if not exists products_compatibility_trgm_idx
  on public.products using gin (compatibility gin_trgm_ops);

-- `sku` should already be the primary key (or unique) on products; if it is
-- not, add a unique index so product page lookups stay indexed:
-- create unique index if not exists products_sku_key on public.products (sku);

analyze public.products;
