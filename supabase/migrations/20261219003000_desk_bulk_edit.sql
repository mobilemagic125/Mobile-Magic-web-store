-- Bulk edit: one change, many rows, from the list the owner has already
-- narrowed. He runs this from his phone between customers, so a batch has to
-- say exactly what it will do before it does it, and has to be reversible.
--
-- Shape:
--   desk_bulk_plan     the batch worked out on paper: one row per product per
--                      field that would really move. Nothing is written.
--   desk_bulk_preview  the same plan, counted and sampled for the screen.
--   desk_bulk_apply    runs the plan for real, in one transaction, and tags
--                      every row it touches in product_changes with a batch id.
--   desk_bulk_undo     puts the batch's old values back, but only where the
--                      value is still the one the batch wrote, so a later edit
--                      is never silently thrown away.
--
-- The scope is the same predicate search_products_admin uses, so a batch covers
-- what the list shows, not only the thirty rows on screen.

alter table public.product_changes add column if not exists batch_id uuid;
alter table public.product_changes add column if not exists undone_at timestamptz;

create index if not exists product_changes_batch_idx
  on public.product_changes (batch_id) where batch_id is not null;

-- The change log learns the batch, and learns the fields the bulk edit writes.
-- Every row a batch touches carries its batch id, which is what undo reads.
create or replace function public.log_product_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_by text := coalesce(nullif(auth.jwt() ->> 'email', ''), 'system');
  v_batch uuid := nullif(current_setting('desk.batch_id', true), '')::uuid;
begin
  if new.name_ar is distinct from old.name_ar then
    insert into public.product_changes (sku, name_snapshot, field, old_value, new_value, changed_by, batch_id)
    values (new.sku, new.name_ar, 'name', old.name_ar, new.name_ar, v_by, v_batch);
  end if;

  if new.price_egp is distinct from old.price_egp then
    insert into public.product_changes (sku, name_snapshot, field, old_value, new_value, changed_by, batch_id)
    values (new.sku, new.name_ar, 'price', old.price_egp::text, new.price_egp::text, v_by, v_batch);
  end if;

  if new.compare_price_egp is distinct from old.compare_price_egp then
    insert into public.product_changes (sku, name_snapshot, field, old_value, new_value, changed_by, batch_id)
    values (new.sku, new.name_ar, 'compare_price', old.compare_price_egp::text, new.compare_price_egp::text, v_by, v_batch);
  end if;

  if new.stock is distinct from old.stock then
    insert into public.product_changes (sku, name_snapshot, field, old_value, new_value, changed_by, batch_id)
    values (new.sku, new.name_ar, 'stock', old.stock::text, new.stock::text, v_by, v_batch);
  end if;

  if new.brand is distinct from old.brand then
    insert into public.product_changes (sku, name_snapshot, field, old_value, new_value, changed_by, batch_id)
    values (new.sku, new.name_ar, 'brand', old.brand, new.brand, v_by, v_batch);
  end if;

  if new.product_type is distinct from old.product_type then
    insert into public.product_changes (sku, name_snapshot, field, old_value, new_value, changed_by, batch_id)
    values (new.sku, new.name_ar, 'type', old.product_type, new.product_type, v_by, v_batch);
  end if;

  if new.compatibility is distinct from old.compatibility then
    insert into public.product_changes (sku, name_snapshot, field, old_value, new_value, changed_by, batch_id)
    values (new.sku, new.name_ar, 'compatibility', old.compatibility, new.compatibility, v_by, v_batch);
  end if;

  if new.category_slug is distinct from old.category_slug then
    insert into public.product_changes (sku, name_snapshot, field, old_value, new_value, changed_by, batch_id)
    values (new.sku, new.name_ar, 'category', old.category_slug, new.category_slug, v_by, v_batch);
  end if;

  if new.description_ar is distinct from old.description_ar then
    insert into public.product_changes (sku, name_snapshot, field, old_value, new_value, changed_by, batch_id)
    values (new.sku, new.name_ar, 'description', left(old.description_ar, 200), left(new.description_ar, 200), v_by, v_batch);
  end if;

  if new.image_url is distinct from old.image_url then
    insert into public.product_changes (sku, name_snapshot, field, old_value, new_value, changed_by, batch_id)
    values (new.sku, new.name_ar, 'image', left(old.image_url, 200), left(new.image_url, 200), v_by, v_batch);
  end if;

  if new.is_active is distinct from old.is_active then
    insert into public.product_changes (sku, name_snapshot, field, old_value, new_value, changed_by, batch_id)
    values (
      new.sku, new.name_ar, 'visibility',
      case when old.is_active then 'active' else 'hidden' end,
      case when new.is_active then 'active' else 'hidden' end,
      v_by, v_batch);
  end if;

  return new;
end;
$$;

-- The rows a batch covers: exactly what the list shows for the same search term
-- and the same gap filter, or the rows he ticked by hand.
create or replace function public.desk_bulk_scope(p_query text, p_gap text, p_skus text[])
returns table (id uuid, sku text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.sku
  from public.products p
  where case
    when p_skus is not null then p.sku = any(p_skus)
    else (
      (
        public.normalize_ar(coalesce(p_query, '')) = ''
        or public.normalize_ar(p.name_ar) like '%' || public.normalize_ar(p_query) || '%'
        or public.normalize_ar(p.sku) like '%' || public.normalize_ar(p_query) || '%'
        or public.normalize_ar(p.brand) like '%' || public.normalize_ar(p_query) || '%'
        or public.normalize_ar(p.product_type) like '%' || public.normalize_ar(p_query) || '%'
      )
      and case p_gap
        when 'no_image' then coalesce(btrim(p.image_url), '') = ''
          and not exists (
            select 1 from public.product_images pi
            where pi.product_id = p.id and coalesce(btrim(pi.url), '') <> ''
          )
        when 'no_brand' then coalesce(btrim(p.brand), '') = ''
        when 'no_compat' then coalesce(btrim(p.compatibility), '') = ''
        when 'no_desc' then coalesce(btrim(p.description_ar), '') = ''
        when 'price_le_1' then p.price_egp is not null and p.price_egp <= 1
        else true
      end
    )
  end;
$$;

revoke all on function public.desk_bulk_scope(text, text, text[]) from public;

-- Checks the batch before anything reads a product, so a bad field, op or value
-- is refused with a sentence instead of half a batch.
create or replace function public.desk_bulk_validate(p_changes jsonb)
returns void
language plpgsql
stable
set search_path = public
as $$
declare
  v_item jsonb;
  v_field text;
  v_op text;
  v_value text;
begin
  if p_changes is null or jsonb_typeof(p_changes) <> 'array' or jsonb_array_length(p_changes) = 0 then
    raise exception 'bulk change cannot be empty' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_changes) > 6 then
    raise exception 'too many fields in one bulk change' using errcode = 'P0001';
  end if;
  if (select count(*) from (
        select jsonb_array_elements(p_changes) ->> 'field' as f
      ) f) <> (select count(distinct f) from (
        select jsonb_array_elements(p_changes) ->> 'field' as f
      ) f) then
    raise exception 'one bulk change cannot name the same field twice' using errcode = 'P0001';
  end if;

  for v_item in select * from jsonb_array_elements(p_changes) loop
    v_field := v_item ->> 'field';
    v_op := coalesce(v_item ->> 'op', 'set');
    v_value := v_item -> 'value' #>> '{}';

    if v_field in ('price_egp', 'compare_price_egp') then
      if v_op not in ('set', 'add', 'sub', 'pct_add', 'pct_sub', 'clear') then
        raise exception 'bulk op % is not allowed for %', v_op, v_field using errcode = 'P0001';
      end if;
      if v_op = 'pct_sub' and v_value::numeric >= 100 then
        raise exception 'a discount of the whole price is not a price' using errcode = 'P0001';
      end if;
      if v_op <> 'clear' and (v_value is null or v_value !~ '^\s*\d+(\.\d+)?\s*$') then
        raise exception 'bulk value for % must be a number', v_field using errcode = 'P0001';
      end if;

    elsif v_field = 'stock' then
      if v_op not in ('set', 'add', 'sub') then
        raise exception 'bulk op % is not allowed for stock', v_op using errcode = 'P0001';
      end if;
      if v_value is null or v_value !~ '^\s*\d+\s*$' then
        raise exception 'bulk value for stock must be a whole number' using errcode = 'P0001';
      end if;

    elsif v_field in ('brand', 'product_type', 'compatibility') then
      if v_op not in ('set', 'clear') then
        raise exception 'bulk op % is not allowed for %', v_op, v_field using errcode = 'P0001';
      end if;

    elsif v_field = 'category_slug' then
      if v_op <> 'set' then
        raise exception 'bulk op % is not allowed for the category', v_op using errcode = 'P0001';
      end if;
      if not exists (select 1 from public.categories c where c.slug = v_value) then
        raise exception 'category % does not exist', coalesce(v_value, '') using errcode = 'P0001';
      end if;

    elsif v_field = 'is_active' then
      if v_op <> 'set' then
        raise exception 'bulk op % is not allowed for visibility', v_op using errcode = 'P0001';
      end if;

    else
      raise exception 'bulk field % is not allowed', coalesce(v_field, '') using errcode = 'P0001';
    end if;
  end loop;
end;
$$;

revoke all on function public.desk_bulk_validate(jsonb) from public;

-- The batch worked out on paper. One row per product per field that would
-- really move, so a row that already holds the value is not counted and not
-- written. The field names are the ones product_changes uses.
create or replace function public.desk_bulk_plan(
  p_query text,
  p_gap text,
  p_skus text[],
  p_changes jsonb
)
returns table (id uuid, sku text, name_ar text, field text, old_value text, new_value text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_field text;
  v_op text;
  v_value text;
  v_old_num numeric;
  v_new_num numeric;
  v_old_txt text;
  v_new_txt text;
  v_new_bool boolean;
  r record;
begin
  if not public.is_store_owner() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  perform public.desk_bulk_validate(p_changes);

  for r in
    select p.* from public.products p
    join public.desk_bulk_scope(p_query, p_gap, p_skus) s on s.id = p.id
    order by p.sku
  loop
    for v_item in select * from jsonb_array_elements(p_changes) loop
      v_field := v_item ->> 'field';
      v_op := coalesce(v_item ->> 'op', 'set');
      v_value := v_item -> 'value' #>> '{}';

      if v_field in ('price_egp', 'compare_price_egp') then
        v_old_num := case v_field when 'price_egp' then r.price_egp else r.compare_price_egp end;
        v_new_num := case v_op
          when 'clear' then null
          when 'set' then round(v_value::numeric, 2)
          -- A computed price lands on a whole pound, the way the shop prices
          -- things; a price he typed himself is kept to the piastre.
          when 'add' then round(coalesce(v_old_num, 0) + v_value::numeric)
          when 'sub' then round(coalesce(v_old_num, 0) - v_value::numeric)
          when 'pct_add' then round(coalesce(v_old_num, 0) * (1 + v_value::numeric / 100))
          when 'pct_sub' then round(coalesce(v_old_num, 0) * (1 - v_value::numeric / 100))
        end;
        if v_new_num is distinct from v_old_num then
          return query select r.id, r.sku, r.name_ar, v_field,
            v_old_num::text, v_new_num::text;
        end if;

      elsif v_field = 'stock' then
        v_old_num := coalesce(r.stock, 0);
        v_new_num := case v_op
          when 'set' then greatest(0, v_value::int)
          when 'add' then greatest(0, v_old_num + v_value::int)
          when 'sub' then greatest(0, v_old_num - v_value::int)
        end;
        if v_new_num <> v_old_num then
          return query select r.id, r.sku, r.name_ar, 'stock',
            v_old_num::text, v_new_num::text;
        end if;

      elsif v_field in ('brand', 'product_type', 'compatibility') then
        v_old_txt := case v_field
          when 'brand' then r.brand
          when 'product_type' then r.product_type
          else r.compatibility
        end;
        v_new_txt := case when v_op = 'clear' then null
          else nullif(btrim(coalesce(v_value, '')), '') end;
        if coalesce(btrim(v_old_txt), '') is distinct from coalesce(v_new_txt, '') then
          return query select r.id, r.sku, r.name_ar, v_field, v_old_txt, v_new_txt;
        end if;

      elsif v_field = 'category_slug' then
        if coalesce(v_value, '') is distinct from coalesce(r.category_slug, '') then
          return query select r.id, r.sku, r.name_ar, 'category', r.category_slug, v_value;
        end if;

      elsif v_field = 'is_active' then
        v_new_bool := (v_value in ('true', 't', '1'));
        if coalesce(r.is_active, true) is distinct from v_new_bool then
          return query select r.id, r.sku, r.name_ar, 'visibility',
            case when coalesce(r.is_active, true) then 'active' else 'hidden' end,
            case when v_new_bool then 'active' else 'hidden' end;
        end if;
      end if;
    end loop;
  end loop;
end;
$$;

revoke all on function public.desk_bulk_plan(text, text, text[], jsonb) from public;

-- The same plan, counted and sampled for the screen. Writes nothing.
create or replace function public.desk_bulk_preview(
  p_query text,
  p_gap text,
  p_skus text[],
  p_changes jsonb,
  p_sample int default 20
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_scope bigint;
  v_changed bigint;
  v_blocked bigint;
  v_big boolean;
  v_sample jsonb;
begin
  if not public.is_store_owner() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  drop table if exists pg_temp.desk_bulk_plan_rows;
  create temp table desk_bulk_plan_rows on commit drop as
    select * from public.desk_bulk_plan(p_query, p_gap, p_skus, p_changes);

  select count(*) into v_scope from public.desk_bulk_scope(p_query, p_gap, p_skus);
  select count(distinct id) into v_changed from desk_bulk_plan_rows;

  select count(*) into v_blocked
  from desk_bulk_plan_rows
  where field in ('price_egp', 'compare_price_egp') and new_value::numeric < 0;

  select exists (
    select 1 from desk_bulk_plan_rows
    where field in ('price_egp', 'compare_price_egp')
      and old_value::numeric > 0
      and abs(new_value::numeric - old_value::numeric) / old_value::numeric > 0.5
  ) into v_big;

  select coalesce(jsonb_agg(jsonb_build_object(
      'sku', sku, 'name_ar', name_ar, 'fields', fields) order by sku), '[]'::jsonb)
  into v_sample
  from (
    select sku, name_ar,
           jsonb_agg(jsonb_build_object('field', field, 'old', old_value, 'new', new_value)
                     order by field) as fields
    from desk_bulk_plan_rows
    group by sku, name_ar
    order by sku
    limit greatest(1, least(coalesce(p_sample, 20), 50))
  ) s;

  return jsonb_build_object(
    'scope', v_scope,
    'changed', v_changed,
    'blocked', v_blocked,
    'big_move', coalesce(v_big, false),
    'sample', v_sample
  );
end;
$$;

revoke all on function public.desk_bulk_preview(text, text, text[], jsonb, int) from public;
grant execute on function public.desk_bulk_preview(text, text, text[], jsonb, int) to authenticated;

-- Runs the plan for real. One transaction: either every row moves or none does.
create or replace function public.desk_bulk_apply(
  p_query text,
  p_gap text,
  p_skus text[],
  p_changes jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_batch uuid := gen_random_uuid();
  v_changed int;
  v_blocked int;
  v_restored int;
begin
  if not public.is_store_owner() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  drop table if exists pg_temp.desk_bulk_plan_rows;
  create temp table desk_bulk_plan_rows on commit drop as
    select * from public.desk_bulk_plan(p_query, p_gap, p_skus, p_changes);

  select count(distinct id) into v_changed from desk_bulk_plan_rows;
  if v_changed = 0 then
    return jsonb_build_object('batch_id', null, 'changed', 0);
  end if;

  select count(*) into v_blocked
  from desk_bulk_plan_rows
  where field in ('price_egp', 'compare_price_egp') and new_value::numeric < 0;
  if v_blocked > 0 then
    raise exception 'bulk price would go below zero on % rows', v_blocked using errcode = 'P0001';
  end if;

  -- Every change the statements below write is tagged with this batch.
  perform set_config('desk.batch_id', v_batch::text, true);

  update public.products p set price_egp = b.new_value::numeric
    from desk_bulk_plan_rows b
    where b.field = 'price_egp' and b.id = p.id;
  update public.products p set compare_price_egp = b.new_value::numeric
    from desk_bulk_plan_rows b
    where b.field = 'compare_price_egp' and b.id = p.id;
  update public.products p set stock = b.new_value::int
    from desk_bulk_plan_rows b
    where b.field = 'stock' and b.id = p.id;
  update public.products p set brand = b.new_value
    from desk_bulk_plan_rows b
    where b.field = 'brand' and b.id = p.id;
  update public.products p set product_type = b.new_value
    from desk_bulk_plan_rows b
    where b.field = 'product_type' and b.id = p.id;
  update public.products p set compatibility = b.new_value
    from desk_bulk_plan_rows b
    where b.field = 'compatibility' and b.id = p.id;
  update public.products p set category_slug = b.new_value
    from desk_bulk_plan_rows b
    where b.field = 'category' and b.id = p.id;
  update public.products p set is_active = (b.new_value = 'active')
    from desk_bulk_plan_rows b
    where b.field = 'visibility' and b.id = p.id;

  return jsonb_build_object(
    'batch_id', v_batch,
    'changed', v_changed,
    'fields', (select jsonb_agg(distinct field) from desk_bulk_plan_rows)
  );
end;
$$;

revoke all on function public.desk_bulk_apply(text, text, text[], jsonb) from public;
grant execute on function public.desk_bulk_apply(text, text, text[], jsonb) to authenticated;

-- Puts a batch back. Only where the value is still the one the batch wrote, so
-- an edit made after the batch is never thrown away; the rest is reported.
create or replace function public.desk_bulk_undo(p_batch_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rows int;
  v_restored int := 0;
  v_step int;
  v_done timestamptz;
begin
  if not public.is_store_owner() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select max(undone_at) into v_done
  from public.product_changes where batch_id = p_batch_id;
  if v_done is not null then
    raise exception 'this batch was already put back' using errcode = 'P0001';
  end if;

  select count(*) into v_rows from public.product_changes where batch_id = p_batch_id;
  if v_rows = 0 then
    raise exception 'no batch % to put back', p_batch_id using errcode = 'P0001';
  end if;

  drop table if exists pg_temp.desk_undo_rows;
  create temp table desk_undo_rows on commit drop as
    select distinct on (sku, field) sku, field, old_value, new_value
    from public.product_changes
    where batch_id = p_batch_id
      and field in ('price', 'compare_price', 'stock', 'brand', 'type',
                    'compatibility', 'category', 'visibility')
    order by sku, field, changed_at desc;

  update public.products p set price_egp = u.old_value::numeric
    from desk_undo_rows u
    where u.field = 'price' and u.sku = p.sku
      and p.price_egp is not distinct from u.new_value::numeric;
  get diagnostics v_step = row_count; v_restored := v_restored + v_step;

  update public.products p set compare_price_egp = u.old_value::numeric
    from desk_undo_rows u
    where u.field = 'compare_price' and u.sku = p.sku
      and p.compare_price_egp is not distinct from u.new_value::numeric;
  get diagnostics v_step = row_count; v_restored := v_restored + v_step;

  update public.products p set stock = u.old_value::int
    from desk_undo_rows u
    where u.field = 'stock' and u.sku = p.sku
      and coalesce(p.stock, 0) = u.new_value::int;
  get diagnostics v_step = row_count; v_restored := v_restored + v_step;

  update public.products p set brand = u.old_value
    from desk_undo_rows u
    where u.field = 'brand' and u.sku = p.sku
      and coalesce(btrim(p.brand), '') = coalesce(btrim(u.new_value), '');
  get diagnostics v_step = row_count; v_restored := v_restored + v_step;

  update public.products p set product_type = u.old_value
    from desk_undo_rows u
    where u.field = 'type' and u.sku = p.sku
      and coalesce(btrim(p.product_type), '') = coalesce(btrim(u.new_value), '');
  get diagnostics v_step = row_count; v_restored := v_restored + v_step;

  update public.products p set compatibility = u.old_value
    from desk_undo_rows u
    where u.field = 'compatibility' and u.sku = p.sku
      and coalesce(btrim(p.compatibility), '') = coalesce(btrim(u.new_value), '');
  get diagnostics v_step = row_count; v_restored := v_restored + v_step;

  update public.products p set category_slug = u.old_value
    from desk_undo_rows u
    where u.field = 'category' and u.sku = p.sku
      and coalesce(p.category_slug, '') = coalesce(u.new_value, '');
  get diagnostics v_step = row_count; v_restored := v_restored + v_step;

  update public.products p set is_active = (u.old_value = 'active')
    from desk_undo_rows u
    where u.field = 'visibility' and u.sku = p.sku
      and coalesce(p.is_active, true) = (u.new_value = 'active');
  get diagnostics v_step = row_count; v_restored := v_restored + v_step;

  update public.product_changes set undone_at = now()
  where batch_id = p_batch_id;

  return jsonb_build_object('restored', v_restored, 'rows_in_batch', v_rows);
end;
$$;

revoke all on function public.desk_bulk_undo(uuid) from public;
grant execute on function public.desk_bulk_undo(uuid) to authenticated;
