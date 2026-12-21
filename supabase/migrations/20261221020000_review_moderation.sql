-- Reviews wait for the shop's approval before they appear.
--
-- Until now a review went straight to the product page and the owner could hide
-- it afterwards. He wants to read each one first, so the default is `pending`:
-- a new review is stored, the desk sees it, and nothing shows in the store
-- until it is approved. Approving is one click in the desk.
--
-- Whether reviews publish on their own is one setting, not a code change:
-- `review_settings.auto_publish`. Flipping it to true puts new reviews live
-- immediately and leaves approval as an after-the-fact control; the desk can
-- flip it back. Everything else (the views, the storefront, the form) is
-- unchanged either way.
--
-- Safe to re-run: every statement is guarded or replaces an earlier version.

-- ---------------------------------------------------------------------------
-- The three states a review can be in
-- ---------------------------------------------------------------------------

alter table public.product_reviews drop constraint if exists product_reviews_status_check;
alter table public.product_reviews add constraint product_reviews_status_check
  check (status in ('pending', 'published', 'hidden'));

alter table public.product_reviews alter column status set default 'pending';

create index if not exists product_reviews_pending_idx
  on public.product_reviews (created_at desc)
  where status = 'pending';

-- ---------------------------------------------------------------------------
-- The one setting
-- ---------------------------------------------------------------------------

create table if not exists public.review_settings (
  -- A single row, so `id` is always true and the table can never grow.
  id boolean primary key default true,
  auto_publish boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint review_settings_single_row check (id)
);

insert into public.review_settings (id, auto_publish)
values (true, false)
on conflict (id) do nothing;

alter table public.review_settings enable row level security;

revoke all on table public.review_settings from public;
revoke all on table public.review_settings from anon, authenticated;

drop policy if exists "owner reads review settings" on public.review_settings;
create policy "owner reads review settings" on public.review_settings
  for select to authenticated
  using (public.is_store_owner());

drop policy if exists "owner updates review settings" on public.review_settings;
create policy "owner updates review settings" on public.review_settings
  for update to authenticated
  using (public.is_store_owner())
  with check (public.is_store_owner());

grant select on public.review_settings to authenticated;
grant update (auto_publish, updated_at) on public.review_settings to authenticated;

create or replace function public.review_settings_touch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists review_settings_touch on public.review_settings;
create trigger review_settings_touch
  before update on public.review_settings
  for each row execute function public.review_settings_touch();

-- ---------------------------------------------------------------------------
-- A new review follows the setting
-- ---------------------------------------------------------------------------

create or replace function public.submit_product_review(
  p_reference text,
  p_phone text,
  p_sku text,
  p_rating integer,
  p_body text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text;
  v_ref text;
  v_sku text;
  v_body text;
  v_order record;
  v_name text;
  v_status text;
  v_review public.product_reviews%rowtype;
begin
  if p_rating is null or p_rating < 1 or p_rating > 5 then
    return jsonb_build_object('ok', false, 'code', 'bad_rating');
  end if;

  v_sku := btrim(coalesce(p_sku, ''));
  if v_sku = '' then
    return jsonb_build_object('ok', false, 'code', 'bad_product');
  end if;

  v_body := nullif(btrim(coalesce(p_body, '')), '');
  if v_body is not null and char_length(v_body) > 1000 then
    return jsonb_build_object('ok', false, 'code', 'body_too_long');
  end if;

  v_key := public.review_phone_key(p_phone);
  if v_key is null then
    return jsonb_build_object('ok', false, 'code', 'bad_phone');
  end if;

  v_ref := upper(btrim(coalesce(p_reference, '')));
  if v_ref !~ '^MM-[0-9]{6}$' then
    return jsonb_build_object('ok', false, 'code', 'order_not_found');
  end if;

  -- Ten tries per number an hour, twenty per order number: a customer typing a
  -- wrong digit is fine, a script walking order numbers is not.
  if not public.rate_limit_hit('review-phone', v_key, 10, 3600)
     or not public.rate_limit_hit('review-ref', v_ref, 20, 3600) then
    return jsonb_build_object('ok', false, 'code', 'rate_limited');
  end if;

  select id, reference, status, customer_name, customer_phone, alt_phone
    into v_order
    from public.orders
   where upper(reference) = v_ref;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'order_not_found');
  end if;

  if public.review_phone_key(v_order.customer_phone) is distinct from v_key
     and public.review_phone_key(v_order.alt_phone) is distinct from v_key then
    return jsonb_build_object('ok', false, 'code', 'order_not_found');
  end if;

  if v_order.status in ('canceled', 'returned') then
    return jsonb_build_object('ok', false, 'code', 'order_not_eligible');
  end if;

  if not exists (
    select 1 from public.order_items i
    where i.order_id = v_order.id and i.sku = v_sku
  ) then
    return jsonb_build_object('ok', false, 'code', 'not_in_order');
  end if;

  if not exists (select 1 from public.products p where p.sku = v_sku) then
    return jsonb_build_object('ok', false, 'code', 'bad_product');
  end if;

  v_name := public.review_author_name(v_order.customer_name);

  select case when s.auto_publish then 'published' else 'pending' end
    into v_status
    from public.review_settings s
   where s.id;
  v_status := coalesce(v_status, 'pending');

  begin
    insert into public.product_reviews
      (order_id, sku, rating, body, author_name, customer_key, status)
    values
      (v_order.id, v_sku, p_rating, v_body, v_name, v_key, v_status)
    returning * into v_review;
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'code', 'already_reviewed');
  end;

  return jsonb_build_object(
    'ok', true,
    'review', jsonb_build_object(
      'id', v_review.id,
      'sku', v_review.sku,
      'rating', v_review.rating,
      'body', v_review.body,
      'author_name', v_review.author_name,
      'status', v_review.status,
      'created_at', v_review.created_at
    )
  );
end;
$$;

revoke all on function public.submit_product_review(text, text, text, integer, text) from public;
grant execute on function public.submit_product_review(text, text, text, integer, text)
  to anon, authenticated;
