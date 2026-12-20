-- Product reviews, written only by customers who actually bought the item.
--
-- A review is not free text someone can post: it is tied to one order line
-- (`order_id` + `sku`) that really exists in `order_items`, and the person
-- posting it has to know both the order number (MM-XXXXXX) and the mobile
-- number the order was placed with. The check runs inside
-- `submit_product_review()` below, which is the only way a row gets in: the
-- table itself is closed to anon and authenticated.
--
-- No seeded rows, no imported reviews, no invented names. An empty product page
-- is the honest state of a shop that has not sold that item yet.
--
-- What a visitor may read is a view with the public columns only; the customer
-- key (a hash of the normalised mobile number, used to keep one review per
-- customer per product) never leaves the table.
--
-- Safe to re-run: every statement is guarded or replaces an earlier version.

create table if not exists public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  -- The order line the review is for. Deleting the order takes its reviews.
  order_id uuid not null references public.orders (id) on delete cascade,
  sku text not null references public.products (sku) on delete cascade,
  rating smallint not null,
  body text,
  -- First name plus the first letter of the family name: "أحمد ع.".
  author_name text not null,
  -- sha256 of the normalised mobile number (see review_phone_key below).
  customer_key text not null,
  status text not null default 'published',
  admin_reply text,
  admin_reply_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_reviews_rating_range check (rating between 1 and 5),
  constraint product_reviews_status_check check (status in ('published', 'hidden')),
  constraint product_reviews_body_length check (body is null or char_length(body) <= 1000),
  constraint product_reviews_reply_length check (
    admin_reply is null or char_length(admin_reply) <= 1000
  ),
  -- One review per order line...
  constraint product_reviews_order_line unique (order_id, sku),
  -- ...and one per customer per product, however many orders they placed.
  constraint product_reviews_one_per_customer unique (sku, customer_key)
);

create index if not exists product_reviews_sku_created_idx
  on public.product_reviews (sku, created_at desc);

create index if not exists product_reviews_status_created_idx
  on public.product_reviews (status, created_at desc);

alter table public.product_reviews enable row level security;

-- A new Supabase table carries default grants to anon and authenticated, so
-- both are named here as well as `public`.
revoke all on table public.product_reviews from public;
revoke all on table public.product_reviews from anon, authenticated;

drop policy if exists "owner reads reviews" on public.product_reviews;
create policy "owner reads reviews" on public.product_reviews
  for select to authenticated
  using (public.is_store_owner());

drop policy if exists "owner moderates reviews" on public.product_reviews;
create policy "owner moderates reviews" on public.product_reviews
  for update to authenticated
  using (public.is_store_owner())
  with check (public.is_store_owner());

grant select on public.product_reviews to authenticated;
-- Only the moderation columns can be written from the desk. The review text
-- itself is what the customer sent.
grant update (status, admin_reply, admin_reply_at, updated_at)
  on public.product_reviews to authenticated;

-- The review belongs to the customer: hiding it and answering it are the only
-- things the shop can do to it.
create or replace function public.product_reviews_lock_fields()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.id is distinct from old.id
     or new.order_id is distinct from old.order_id
     or new.sku is distinct from old.sku
     or new.rating is distinct from old.rating
     or new.body is distinct from old.body
     or new.author_name is distinct from old.author_name
     or new.customer_key is distinct from old.customer_key
     or new.created_at is distinct from old.created_at then
    raise exception 'only the moderation fields can be changed';
  end if;

  if new.admin_reply is distinct from old.admin_reply then
    new.admin_reply_at := case
      when nullif(btrim(coalesce(new.admin_reply, '')), '') is null then null
      else now()
    end;
  else
    new.admin_reply_at := old.admin_reply_at;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists product_reviews_lock_fields on public.product_reviews;
create trigger product_reviews_lock_fields
  before update on public.product_reviews
  for each row execute function public.product_reviews_lock_fields();

-- ---------------------------------------------------------------------------
-- What the storefront reads
-- ---------------------------------------------------------------------------

-- Published reviews, without the customer key or the order. The view runs as
-- its owner, so it reads the table directly while anon still has no grant on it.
create or replace view public.product_reviews_public as
select id, sku, rating, body, author_name, admin_reply, admin_reply_at, created_at
from public.product_reviews
where status = 'published';

grant select on public.product_reviews_public to anon, authenticated;

-- One row per product that has at least one published review. A product with
-- no reviews is simply absent, so a card cannot show an empty star row.
create or replace view public.product_ratings as
select
  sku,
  count(*)::int as review_count,
  round(avg(rating)::numeric, 2) as average_rating
from public.product_reviews
where status = 'published'
group by sku;

grant select on public.product_ratings to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Writing a review
-- ---------------------------------------------------------------------------

-- The mobile number in the form Egypt actually uses, as a key that can be
-- compared: 01001234567, +20 100 123 4567 and 201001234567 all hash the same.
-- Anything that is not an Egyptian mobile comes back null.
create or replace function public.review_phone_key(p_phone text)
returns text
language plpgsql
immutable
as $$
declare
  d text;
begin
  d := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  if d = '' then
    return null;
  end if;

  if left(d, 2) = '00' then
    d := substr(d, 3);
  end if;
  if left(d, 2) = '20' then
    d := substr(d, 3);
  end if;
  if left(d, 1) = '0' then
    d := substr(d, 2);
  end if;

  if d !~ '^(10|11|12|15)[0-9]{8}$' then
    return null;
  end if;

  return encode(extensions.digest('20' || d, 'sha256'), 'hex');
end;
$$;

revoke all on function public.review_phone_key(text) from public;
grant execute on function public.review_phone_key(text) to anon, authenticated;

-- The name shown next to a review: the first name, and the first letter of the
-- family name when there is one.
create or replace function public.review_author_name(p_name text)
returns text
language plpgsql
immutable
as $$
declare
  parts text[];
begin
  parts := regexp_split_to_array(btrim(coalesce(p_name, '')), '\s+');
  if parts[1] is null or parts[1] = '' then
    return 'عميل';
  end if;
  if array_length(parts, 1) > 1 and coalesce(parts[2], '') <> '' then
    return parts[1] || ' ' || left(parts[2], 1) || '.';
  end if;
  return parts[1];
end;
$$;

revoke all on function public.review_author_name(text) from public;
grant execute on function public.review_author_name(text) to anon, authenticated;

/**
 * Records a review for one product the customer actually bought.
 *
 * Called from the storefront with the anon key. Everything the browser sends is
 * checked here: the order has to exist, the mobile number has to be the one on
 * that order (the main or the alternate), the product has to be on that order,
 * and the order cannot be canceled or returned. The order number and the mobile
 * number answer the same way whether the order is missing or the number is
 * wrong, so the form cannot be used to fish for which order numbers exist.
 *
 * Returns {ok: true, review} or {ok: false, code}. The caller turns the code
 * into a message; nothing here is meant to be shown raw.
 */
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

  begin
    insert into public.product_reviews (order_id, sku, rating, body, author_name, customer_key)
    values (v_order.id, v_sku, p_rating, v_body, v_name, v_key)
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
      'created_at', v_review.created_at
    )
  );
end;
$$;

revoke all on function public.submit_product_review(text, text, text, integer, text) from public;
grant execute on function public.submit_product_review(text, text, text, integer, text)
  to anon, authenticated;
