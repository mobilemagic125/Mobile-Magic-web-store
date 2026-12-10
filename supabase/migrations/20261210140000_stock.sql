-- Stock moves with the order.
--
-- `place_order` does everything in one transaction: it locks the product rows
-- it is about to sell, checks price and stock, writes the order and its items
-- and takes the stock down. Two customers racing for the last unit cannot both
-- win, and stock can never go below zero.
--
-- Cancelling an order from the desk puts the stock back, exactly once.

alter table public.orders
  add column if not exists stock_restored boolean not null default false;

create or replace function public.place_order(
  p_customer_name text,
  p_phone text,
  p_alt_phone text,
  p_governorate text,
  p_address text,
  p_notes text,
  p_items jsonb,
  p_client_token text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_free_shipping constant numeric := 500;
  v_shipping_fee constant numeric := 50;
  v_max_quantity constant int := 20;
  v_max_lines constant int := 30;

  v_line record;
  v_prod record;
  v_existing record;
  v_priced jsonb := '[]'::jsonb;
  v_problems jsonb := '[]'::jsonb;
  v_out_items jsonb;
  v_subtotal numeric := 0;
  v_shipping numeric := 0;
  v_total numeric;
  v_reference text;
  v_order_id uuid;
  v_created_at timestamptz;
  v_attempt int;
  v_updated int;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    return jsonb_build_object('ok', false, 'code', 'bad_cart', 'error', 'السلة فاضية.');
  end if;
  if jsonb_array_length(p_items) > v_max_lines then
    return jsonb_build_object('ok', false, 'code', 'bad_cart', 'error', 'عدد المنتجات في الطلب كبير جداً.');
  end if;

  -- A retried checkout must not create a second order.
  if p_client_token is not null then
    select id, reference, subtotal_egp, shipping_egp, total_egp, created_at
      into v_existing
      from public.orders where client_token = p_client_token;
    if found then
      return jsonb_build_object(
        'ok', true, 'duplicated', true, 'reference', v_existing.reference,
        'subtotal', v_existing.subtotal_egp, 'shipping', v_existing.shipping_egp,
        'total', v_existing.total_egp, 'created_at', v_existing.created_at);
    end if;
  end if;

  -- Lock every product this order touches, in sku order, so two checkouts can
  -- never deadlock and can never both take the last unit.
  for v_line in
    select sku, sum(quantity)::int as quantity
    from (
      select
        nullif(btrim(coalesce(x->>'sku', '')), '') as sku,
        coalesce((x->>'quantity')::int, 0) as quantity
      from jsonb_array_elements(p_items) x
    ) s
    where quantity > 0
    group by sku
    order by sku
  loop
    if v_line.sku is null or v_line.quantity > v_max_quantity then
      return jsonb_build_object('ok', false, 'code', 'bad_cart',
        'error', format('أقصى كمية للمنتج الواحد %s قطعة.', v_max_quantity));
    end if;

    select sku, name_ar, price_egp, stock, is_active into v_prod
      from public.products where sku = v_line.sku for update;

    if not found or v_prod.is_active is not true then
      v_problems := v_problems || jsonb_build_object(
        'sku', v_line.sku, 'name', v_line.sku, 'reason', 'unavailable', 'available', 0);
    elsif coalesce(v_prod.price_egp, 0) <= 0 then
      v_problems := v_problems || jsonb_build_object(
        'sku', v_line.sku, 'name', coalesce(v_prod.name_ar, v_line.sku),
        'reason', 'no_price', 'available', coalesce(v_prod.stock, 0));
    elsif coalesce(v_prod.stock, 0) < v_line.quantity then
      v_problems := v_problems || jsonb_build_object(
        'sku', v_line.sku, 'name', coalesce(v_prod.name_ar, v_line.sku),
        'reason', 'out_of_stock', 'available', coalesce(v_prod.stock, 0));
    else
      v_priced := v_priced || jsonb_build_object(
        'sku', v_line.sku, 'name', coalesce(v_prod.name_ar, v_line.sku),
        'quantity', v_line.quantity, 'price', v_prod.price_egp);
      v_subtotal := v_subtotal + v_prod.price_egp * v_line.quantity;
    end if;
  end loop;

  if jsonb_array_length(v_problems) > 0 then
    return jsonb_build_object('ok', false, 'code', 'cart_rejected', 'details', v_problems);
  end if;

  v_subtotal := round(v_subtotal, 2);
  v_shipping := case when v_subtotal >= v_free_shipping then 0 else v_shipping_fee end;
  v_total := round(v_subtotal + v_shipping, 2);

  for v_attempt in 1..8 loop
    v_reference := 'MM-' || lpad((100000 + floor(random() * 900000))::bigint::text, 6, '0');
    begin
      insert into public.orders (
        reference, status, payment_method, customer_name, customer_phone, alt_phone,
        governorate, address, notes, subtotal_egp, shipping_egp, total_egp, client_token)
      values (
        v_reference, 'pending', 'cod', p_customer_name, p_phone, nullif(btrim(coalesce(p_alt_phone, '')), ''),
        p_governorate, p_address, nullif(btrim(coalesce(p_notes, '')), ''),
        v_subtotal, v_shipping, v_total, p_client_token)
      returning id, created_at into v_order_id, v_created_at;
      exit;
    exception when unique_violation then
      if sqlerrm ilike '%client_token%' then
        select id, reference, subtotal_egp, shipping_egp, total_egp, created_at
          into v_existing
          from public.orders where client_token = p_client_token;
        if found then
          return jsonb_build_object(
            'ok', true, 'duplicated', true, 'reference', v_existing.reference,
            'subtotal', v_existing.subtotal_egp, 'shipping', v_existing.shipping_egp,
            'total', v_existing.total_egp, 'created_at', v_existing.created_at);
        end if;
      end if;
      v_order_id := null; -- reference collision: draw another one
    end;
  end loop;

  if v_order_id is null then
    return jsonb_build_object('ok', false, 'code', 'insert_failed');
  end if;

  insert into public.order_items (order_id, sku, name_snapshot, quantity, unit_price_egp)
  select v_order_id, x.sku, x.name, x.quantity, x.price
  from jsonb_to_recordset(v_priced) as x(sku text, name text, quantity int, price numeric);

  update public.products p
    set stock = coalesce(p.stock, 0) - x.quantity
    from jsonb_to_recordset(v_priced) as x(sku text, name text, quantity int, price numeric)
    where p.sku = x.sku and coalesce(p.stock, 0) >= x.quantity;

  get diagnostics v_updated = row_count;
  if v_updated <> jsonb_array_length(v_priced) then
    -- Should be impossible with the rows locked above; if it ever happens the
    -- whole order rolls back rather than selling stock we do not have.
    raise exception 'stock changed under a locked order (updated % of %)',
      v_updated, jsonb_array_length(v_priced);
  end if;

  select jsonb_agg(jsonb_build_object(
      'sku', i.sku, 'name', i.name_snapshot, 'quantity', i.quantity,
      'unit_price', i.unit_price_egp, 'line_total', round(i.quantity * i.unit_price_egp, 2))
      order by i.sku)
    into v_out_items
    from public.order_items i where i.order_id = v_order_id;

  return jsonb_build_object(
    'ok', true, 'reference', v_reference, 'created_at', v_created_at,
    'subtotal', v_subtotal, 'shipping', v_shipping, 'total', v_total, 'items', v_out_items);
end;
$$;

-- Only the edge function (service role) may place orders.
revoke all on function public.place_order(text, text, text, text, text, text, jsonb, text) from public;

-- Cancelling an order puts its stock back, once.
create or replace function public.orders_restock_on_cancel()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'canceled' and old.status is distinct from 'canceled' then
    if coalesce(old.stock_restored, false) then
      return new;
    end if;
    update public.products p
      set stock = coalesce(p.stock, 0) + i.quantity
      from public.order_items i
      where i.order_id = new.id and i.sku = p.sku;
    new.stock_restored := true;
  elsif old.status = 'canceled' and new.status is distinct from 'canceled' then
    raise exception 'a canceled order cannot be reopened';
  end if;
  return new;
end;
$$;

drop trigger if exists orders_restock_on_cancel on public.orders;
create trigger orders_restock_on_cancel
  before update on public.orders
  for each row execute function public.orders_restock_on_cancel();
