-- A return waits for his word before the pieces go back on the shelf.
--
-- Last night a return put its units straight back into sellable stock, the same
-- way a cancellation does. That is wrong for a shop: the customer says he is
-- sending it back, the courier takes days, and the pieces come back opened,
-- scratched, or one short. Stock counted as sellable is stock he sells and
-- cannot ship.
--
-- So a returned order now moves nothing. The order says plainly that the pieces
-- are not back in stock yet, and it carries one action for the moment they are
-- in his hand and he has checked them: put them back. Undoing that action takes
-- the same units off the shelf again, and refuses rather than guess if the shop
-- no longer has them. Undoing the return itself only touches stock when the
-- pieces had actually been put back; a return undone before he restocks changes
-- nothing.

alter table public.orders
  add column if not exists stock_back_at timestamptz;

comment on column public.orders.stock_back_at is
  'When the returned pieces were put back into sellable stock. Null while they wait.';

grant select (stock_back_at) on public.orders to authenticated;

create or replace function public.orders_stock_on_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated int;
begin
  -- A cancellation is an order that never shipped: its units go straight back.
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
  elsif new.status = 'returned' and old.status is distinct from 'returned' then
    -- A return waits. The pieces are counted only when he says they came back
    -- sound, through desk_put_return_back.
    null;
  elsif old.status = 'returned' and new.status is distinct from 'returned' then
    -- Undoing the return takes units back only if they were put back.
    if coalesce(old.stock_restored, false) then
      update public.products p
        set stock = coalesce(p.stock, 0) - i.quantity
        from public.order_items i
        where i.order_id = new.id
          and i.sku = p.sku
          and coalesce(p.stock, 0) >= i.quantity;
      get diagnostics v_updated = row_count;
      if v_updated <> (select count(*) from public.order_items where order_id = new.id) then
        raise exception 'not enough stock to reopen a returned order'
          using errcode = 'P0001';
      end if;
      new.stock_restored := false;
      new.stock_back_at := null;
    end if;
  end if;
  return new;
end;
$$;

-- The pieces are in his hand and he has checked them: put them back on the
-- shelf, once. A line whose product is no longer in the catalog has nowhere to
-- go; it is reported back rather than silently dropped.
create or replace function public.desk_put_return_back(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order record;
  v_all int;
  v_lines int;
  v_units int;
  v_moved int;
begin
  if not public.is_store_owner() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'الطلب مش موجود.');
  end if;
  if v_order.status <> 'returned' then
    return jsonb_build_object('ok', false, 'error', 'القطع بترجع للمخزون من طلب مرتجع بس.');
  end if;
  if coalesce(v_order.stock_restored, false) then
    return jsonb_build_object('ok', false, 'error', 'القطع رجعت للمخزون قبل كده.');
  end if;

  select count(*) into v_all from public.order_items where order_id = p_order_id;
  select count(*), coalesce(sum(i.quantity), 0)::int
    into v_lines, v_units
    from public.order_items i
    join public.products p on p.sku = i.sku
    where i.order_id = p_order_id;

  if v_lines = 0 then
    return jsonb_build_object('ok', false, 'error', 'أصناف الطلب مش موجودة في المنتجات، ما فيش حاجة تتحط في المخزون.');
  end if;

  update public.products p
    set stock = coalesce(p.stock, 0) + i.quantity
    from public.order_items i
    where i.order_id = p_order_id and i.sku = p.sku;
  get diagnostics v_moved = row_count;
  if v_moved <> v_lines then
    raise exception 'stock moved while a return was going back';
  end if;

  update public.orders
    set stock_restored = true, stock_back_at = now()
    where id = p_order_id;

  insert into public.order_edits (order_id, field, old_value, new_value, changed_by)
  values (p_order_id, 'المخزون', 'القطع لسه مش في المخزون', 'رجعت للمخزون',
          auth.jwt() ->> 'email');

  return jsonb_build_object(
    'ok', true, 'units', v_units, 'lines', v_lines, 'lines_total', v_all);
end;
$$;

-- He put the pieces back and then saw they were not right, or tapped it by
-- mistake: take the same units off the shelf again, and refuse rather than let
-- the shelf go short.
create or replace function public.desk_take_return_out(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order record;
  v_lines int;
  v_units int;
  v_moved int;
  v_short record;
begin
  if not public.is_store_owner() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'الطلب مش موجود.');
  end if;
  if v_order.status <> 'returned' then
    return jsonb_build_object('ok', false, 'error', 'الطلب مش مرتجع.');
  end if;
  if not coalesce(v_order.stock_restored, false) then
    return jsonb_build_object('ok', false, 'error', 'القطع مش في المخزون أصلاً.');
  end if;

  -- Lock the products this order touches, then look before moving anything.
  perform 1
    from public.products p
    join public.order_items i on i.sku = p.sku
    where i.order_id = p_order_id
    for update of p;

  select count(*), coalesce(sum(i.quantity), 0)::int
    into v_lines, v_units
    from public.order_items i
    join public.products p on p.sku = i.sku
    where i.order_id = p_order_id;

  select coalesce(p.name_ar, p.sku) as name, i.quantity, p.stock
    into v_short
    from public.order_items i
    join public.products p on p.sku = i.sku
    where i.order_id = p_order_id
      and coalesce(p.stock, 0) < i.quantity
    limit 1;

  if found then
    return jsonb_build_object('ok', false,
      'error', format('مخزون %s مش كفاية لشيل القطع من المخزون تاني.', v_short.name));
  end if;

  update public.products p
    set stock = coalesce(p.stock, 0) - i.quantity
    from public.order_items i
    where i.order_id = p_order_id and i.sku = p.sku;
  get diagnostics v_moved = row_count;
  if v_moved <> v_lines then
    raise exception 'not enough stock to take the pieces back out' using errcode = 'P0001';
  end if;

  update public.orders
    set stock_restored = false, stock_back_at = null
    where id = p_order_id;

  insert into public.order_edits (order_id, field, old_value, new_value, changed_by)
  values (p_order_id, 'المخزون', 'رجعت للمخزون', 'اتشالت من المخزون تاني',
          auth.jwt() ->> 'email');

  return jsonb_build_object(
    'ok', true, 'units', v_units, 'lines', v_lines, 'lines_total', v_lines);
end;
$$;

revoke all on function public.desk_put_return_back(uuid) from public;
revoke all on function public.desk_take_return_out(uuid) from public;
grant execute on function public.desk_put_return_back(uuid) to authenticated;
grant execute on function public.desk_take_return_out(uuid) to authenticated;
