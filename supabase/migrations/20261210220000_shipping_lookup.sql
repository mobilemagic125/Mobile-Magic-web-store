-- Shipping by governorate, server side.
--
-- The flat 50 and the free-over-500 rule are gone from the order path: the
-- price of delivery is the governorate's row in shipping_rates, which the owner
-- edits from the desk. When there is no rate the order is still recorded, with
-- no shipping amount instead of zero, and the shop tells the customer the
-- shipping will be confirmed with the shop.
--
-- Sinai is two governorates, not one, and the old combined value stays readable
-- on the orders already placed under it.

alter table public.orders alter column shipping_egp drop not null;

alter table public.shipping_rates add column if not exists name_ar text;

insert into public.shipping_rates (governorate_id, eta_text)
values
  ('north-sinai', '3 - 5 أيام عمل'),
  ('south-sinai', '3 - 5 أيام عمل')
on conflict (governorate_id) do nothing;

-- The names the order form shows, kept here so the order path can write the
-- customer's governorate in Arabic without trusting the browser for it.
update public.shipping_rates r
   set name_ar = v.name_ar
  from (values
  ('cairo', 'القاهرة'),
  ('giza', 'الجيزة'),
  ('alex', 'الإسكندرية'),
  ('qalyubia', 'القليوبية'),
  ('dakahlia', 'الدقهلية'),
  ('sharqia', 'الشرقية'),
  ('gharbia', 'الغربية'),
  ('monufia', 'المنوفية'),
  ('beheira', 'البحيرة'),
  ('kafr-el-sheikh', 'كفر الشيخ'),
  ('damietta', 'دمياط'),
  ('ismailia', 'الإسماعيلية'),
  ('port-said', 'بورسعيد'),
  ('suez', 'السويس'),
  ('fayoum', 'الفيوم'),
  ('beni-suef', 'بني سويف'),
  ('minya', 'المنيا'),
  ('asyut', 'أسيوط'),
  ('sohag', 'سوهاج'),
  ('qena', 'قنا'),
  ('luxor', 'الأقصر'),
  ('aswan', 'أسوان'),
  ('red-sea', 'البحر الأحمر'),
  ('matrouh', 'مطروح'),
  ('new-valley', 'الوادي الجديد'),
  ('north-sinai', 'شمال سيناء'),
  ('south-sinai', 'جنوب سيناء'),
  ('sinai', 'شمال وجنوب سيناء')
  ) as v(governorate_id, name_ar)
 where r.governorate_id = v.governorate_id;

update public.shipping_rates
   set is_active = false
 where governorate_id = 'sinai';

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
  v_max_quantity constant int := 20;
  v_max_lines constant int := 30;

  v_line record;
  v_prod record;
  v_existing record;
  v_priced jsonb := '[]'::jsonb;
  v_problems jsonb := '[]'::jsonb;
  v_out_items jsonb;
  v_subtotal numeric := 0;
  v_shipping numeric;
  v_gov_name text;
  v_rate public.shipping_rates%rowtype;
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
  -- Shipping is the courier's rate for the customer's governorate, read from
  -- the table the owner fills in. There is no default fee: if the governorate
  -- has no rate, or the owner switched it off, the order is still taken and the
  -- shipping is settled with the customer, so no amount is recorded at all
  -- rather than zero.
  select * into v_rate
    from public.shipping_rates r
   where r.governorate_id = p_governorate
      or r.name_ar = p_governorate
   limit 1;

  if found and v_rate.is_active and v_rate.fee_egp is not null then
    v_shipping := round(v_rate.fee_egp, 2);
  else
    v_shipping := null;
  end if;

  v_gov_name := coalesce(v_rate.name_ar, p_governorate);
  v_total := round(v_subtotal + coalesce(v_shipping, 0), 2);

  for v_attempt in 1..8 loop
    v_reference := 'MM-' || lpad((100000 + floor(random() * 900000))::bigint::text, 6, '0');
    begin
      insert into public.orders (
        reference, status, payment_method, customer_name, customer_phone, alt_phone,
        governorate, address, notes, subtotal_egp, shipping_egp, total_egp, client_token)
      values (
        v_reference, 'pending', 'cod', p_customer_name, p_phone, nullif(btrim(coalesce(p_alt_phone, '')), ''),
        v_gov_name, p_address, nullif(btrim(coalesce(p_notes, '')), ''),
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
