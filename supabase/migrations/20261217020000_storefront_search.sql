-- Storefront search that understands how people actually type.
--
-- Before this, the shop sent the whole query as one ILIKE pattern: "جراب iphone 15"
-- became '%جراب iphone 15%' and matched nothing, while "جراب" alone matched 1,275.
--
-- Now the query is split into words, each word is folded (hamza, taa marbuta,
-- yaa, Arabic-Indic digits, diacritics) and expanded with the words people use
-- for the same thing (جراب / كفر / cover / case). Every word has to be found
-- somewhere on the product, and results are ranked by where they were found.
-- Safe to re-run: every statement is guarded or replaces an earlier version.

create extension if not exists pg_trgm;

-- One normalized copy of a text, used on both sides of the match.
create or replace function public.search_normalize(p text)
returns text
language sql
immutable
as $$
  select btrim(
    regexp_replace(
      regexp_replace(
        translate(
          lower(coalesce(p, '')),
          'أإآٱةىئؤ٠١٢٣٤٥٦٧٨٩',
          'ااااهيمو0123456789'
        ),
        '[ًٌٍَُِّْـ]+', '', 'g'
      ),
      '[^a-z0-9ء-ي]+', ' ', 'g'
    )
  );
$$;

-- Everything searchable on a product, normalized once at write time so a
-- search never has to normalize 2,300 rows per keystroke.
alter table public.products
  add column if not exists search_text text generated always as (
    public.search_normalize(
      coalesce(name_ar, '') || ' ' ||
      coalesce(brand, '') || ' ' ||
      coalesce(compatibility, '') || ' ' ||
      coalesce(product_type, '') || ' ' ||
      coalesce(sku, '')
    )
  ) stored;

create index if not exists products_search_text_trgm_idx
  on public.products using gin (search_text gin_trgm_ops);

-- The shop role reads products column by column; a new column is invisible to
-- it (and `select *` would fail) until it is granted.
grant select (search_text) on public.products to anon, authenticated;

-- Words shoppers use for the same thing. A token that appears in a group is
-- matched with every word in that group, in both directions: a search for
-- "كفر" finds rows that say "جراب" or "case", and the other way round.
create or replace function public.search_synonyms(p_token text)
returns text[]
language sql
immutable
as $$
  select coalesce(array_agg(distinct v), array[p_token])
  from (
    select p_token as v
    union all
    select unnest(g.v)
    from (values
      (array['جراب', 'كفر', 'كوفر', 'cover', 'case']),
      (array['اسكرينه', 'اسكرين', 'سكرين', 'screen', 'protector', 'شاشه']),
      (array['شاحن', 'شواحن', 'charger', 'adapter', 'محول']),
      (array['كابل', 'كيبل', 'سلك', 'cable']),
      (array['باوربانك', 'powerbank', 'power bank', 'باور']),
      (array['سماعه', 'سماعات', 'هيدفون', 'headphone', 'headphones', 'earbuds', 'ايربودز', 'هاندفري', 'handfree']),
      (array['ساعه', 'ساعات', 'watch', 'watches', 'سوار', 'ستراب', 'strap']),
      (array['ايفون', 'iphone', 'ipone']),
      (array['سامسونج', 'سامسونغ', 'samsung']),
      (array['شاومي', 'xiaomi', 'redmi', 'ريدمي']),
      (array['اوبو', 'oppo']),
      (array['انفينكس', 'infinix']),
      (array['ريلمي', 'realme']),
      (array['هونر', 'honor']),
      (array['تكنو', 'tecno']),
      (array['فيفو', 'vivo']),
      (array['نوكيا', 'nokia']),
      (array['هواوي', 'huawei']),
      (array['ماجسيف', 'magsafe']),
      (array['انكر', 'anker']),
      (array['موكسوم', 'moxom']),
      (array['ماجنتيك', 'majentik']),
      (array['ستارت', 'start']),
      (array['ليتو', 'lito']),
      (array['جوي روم', 'joyroom']),
      (array['اورايمو', 'oraimo']),
      (array['كينجستون', 'kingston']),
      (array['سانديسك', 'sandisk']),
      (array['سبارك بيري', 'spark berry', 'sparkberry']),
      (array['بنسه', 'panseh']),
      (array['ناثينج', 'nothing']),
      (array['ون بلس', 'oneplus']),
      (array['ساوند كور', 'soundcore']),
      (array['سيلاكون', 'سيليكون', 'silicone'])
    ) as g(v)
    where p_token = any(g.v)
  ) s;
$$;

-- One product as the storefront reads it. Kept in one place so every search
-- and home-page function returns exactly the same shape.
create or replace function public.product_json(p public.products)
returns jsonb
language sql
immutable
as $$
  select jsonb_build_object(
    'id', p.id,
    'sku', p.sku,
    'name_ar', p.name_ar,
    'category_slug', p.category_slug,
    'product_type', p.product_type,
    'brand', p.brand,
    'price_egp', p.price_egp,
    'compare_price_egp', p.compare_price_egp,
    'stock', p.stock,
    'compatibility', p.compatibility,
    'description_ar', p.description_ar,
    'image_url', p.image_url,
    'is_active', p.is_active
  );
$$;

/**
 * Search the catalog.
 *
 * p_sort: 'relevance' (default), 'price-asc', 'price-desc' or 'name'.
 * Returns {query, tokens, total, items}. `total` is the full match count for
 * the filters, so the shop can page through the results.
 *
 * Every word must be found for a product to count as a match. When that finds
 * nothing the search relaxes to "any word" instead of showing an empty page.
 */
create or replace function public.search_products(
  p_query text,
  p_category text default null,
  p_deals_only boolean default false,
  p_min_price numeric default null,
  p_max_price numeric default null,
  p_sort text default 'relevance',
  p_limit integer default 24,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_full text := public.search_normalize(p_query);
  v_tokens text[];
  v_ntokens int;
  v_limit int := greatest(1, least(coalesce(p_limit, 24), 96));
  v_offset int := greatest(0, coalesce(p_offset, 0));
  v_min_hits int;
  v_total bigint := 0;
  v_items jsonb := '[]'::jsonb;
begin
  select coalesce(array_agg(t), '{}')
    into v_tokens
  from unnest(string_to_array(v_full, ' ')) as t
  where t <> ''
    and t not in ('في', 'من', 'علي', 'على', 'مع', 'او', 'و', 'ال', 'the', 'for', 'and', 'to');

  v_ntokens := coalesce(array_length(v_tokens, 1), 0);

  if v_ntokens = 0 then
    return jsonb_build_object('query', v_full, 'tokens', '[]'::jsonb, 'total', 0, 'items', '[]'::jsonb);
  end if;

  -- All words first; if that is empty, accept any word.
  for v_min_hits in select unnest(array[v_ntokens, 1]) loop
    with tokens as (
      select t.token, public.search_synonyms(t.token) as variants
      from unnest(v_tokens) as t(token)
    ),
    base as (
      select
        p.*,
        public.search_normalize(p.name_ar) as nm,
        public.search_normalize(p.compatibility) as cp,
        public.search_normalize(coalesce(p.brand, '') || ' ' || coalesce(p.product_type, '')) as bt,
        public.search_normalize(p.sku) as sk
      from public.products p
      where p.is_active
        and (p_category is null or p.category_slug = p_category)
        and (not p_deals_only or p.compare_price_egp is not null)
        and (p_min_price is null or p.price_egp >= p_min_price)
        and (p_max_price is null or p.price_egp <= p_max_price)
    ),
    scored as (
      select
        b.*,
        (select count(*) from tokens k
          where exists (
            select 1 from unnest(k.variants) v
            where case when v ~ '^[0-9]+$'
                       then ' ' || b.search_text || ' ' like '% ' || v || ' %'
                       else b.search_text like '%' || v || '%' end
          )) as hits,
        (select count(*) from tokens k
          where exists (select 1 from unnest(k.variants) v where b.nm like '%' || v || '%')) as name_hits,
        (select count(*) from tokens k
          where exists (select 1 from unnest(k.variants) v where b.cp like '%' || v || '%')) as compat_hits,
        (select count(*) from tokens k
          where exists (select 1 from unnest(k.variants) v where b.bt like '%' || v || '%')) as type_hits,
        (select count(*) from tokens k where k.token = b.sk) as sku_hits,
        similarity(b.search_text, v_full) as sim
      from base b
    ),
    ranked as (
      select
        s.*,
        (case when s.search_text like '%' || v_full || '%' then 40 else 0 end)
          + 10 * s.name_hits
          + 6 * s.compat_hits
          + 4 * s.type_hits
          + 25 * s.sku_hits
          + 3 * s.sim as score
      from scored s
      where s.hits >= v_min_hits
    )
    select
      (select count(*) from ranked),
      coalesce((
        select jsonb_agg(public.product_json(p) order by x.ord)
        from (
          select y.sku, row_number() over () as ord
          from (
            select sku from ranked
            order by
              (case when p_sort = 'relevance' then ranked.score end) desc nulls last,
              (case when p_sort = 'price-asc' then ranked.price_egp end) asc nulls last,
              (case when p_sort = 'price-desc' then ranked.price_egp end) desc nulls last,
              (case when p_sort = 'name' then ranked.name_ar end) asc nulls last,
              ranked.sku asc
            limit v_limit offset v_offset
          ) y
        ) x
        join public.products p on p.sku = x.sku
      ), '[]'::jsonb)
    into v_total, v_items;

    if v_total > 0 then
      exit;
    end if;
  end loop;

  return jsonb_build_object(
    'query', v_full,
    'tokens', to_jsonb(v_tokens),
    'total', v_total,
    'items', v_items
  );
end;
$$;

grant execute on function public.search_normalize(text) to anon, authenticated;
grant execute on function public.search_synonyms(text) to anon, authenticated;
grant execute on function public.product_json(public.products) to anon, authenticated;
grant execute on function public.search_products(text, text, boolean, numeric, numeric, text, integer, integer) to anon, authenticated;
