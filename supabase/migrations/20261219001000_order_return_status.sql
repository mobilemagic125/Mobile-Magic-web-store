-- A returned order is not a cancelled one.
--
-- A cancellation is an order that never shipped; a return is one that went out
-- and came back. The desk needs to tell them apart, because the customer's
-- money, the courier's paperwork and the stock all move differently.
--
-- Stock: the goods physically come back to the shop, so a return puts the units
-- back on the shelf exactly once, the same way a cancellation does. Unlike a
-- cancellation, a return can be undone: it is one tap away in a dropdown on a
-- phone, and a mis-tap must not leave the stock wrong for ever. Undoing it takes
-- the same units back out, and refuses rather than guess if the shop no longer
-- has them.
--
-- Money: a returned order is not a sale, so it is left out of every revenue
-- figure the same way a cancelled one is.

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('pending', 'confirmed', 'fulfilled', 'canceled', 'returned'));

create or replace function public.orders_stock_on_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated int;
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
  elsif new.status = 'returned' and old.status is distinct from 'returned' then
    if coalesce(old.stock_restored, false) then
      return new;
    end if;
    update public.products p
      set stock = coalesce(p.stock, 0) + i.quantity
      from public.order_items i
      where i.order_id = new.id and i.sku = p.sku;
    new.stock_restored := true;
  elsif old.status = 'returned' and new.status is distinct from 'returned' then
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
  end if;
  return new;
end;
$$;

drop trigger if exists orders_restock_on_cancel on public.orders;
drop function if exists public.orders_restock_on_cancel();

create trigger orders_stock_on_status
  before update on public.orders
  for each row execute function public.orders_stock_on_status();

-- Revenue leaves a returned order out, exactly as it leaves out a cancellation.
create or replace function public.desk_sales()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_week_start timestamptz := now() - interval '7 days';
  v_month_start timestamptz := date_trunc('month', now());
  v jsonb;
begin
  if not public.is_store_owner() then
    raise exception 'not allowed' using errcode = 'P0001';
  end if;

  select jsonb_build_object(
    'week_orders', (select count(*) from public.orders
                    where created_at >= v_week_start and status not in ('canceled', 'returned')),
    'week_value', (select coalesce(sum(total_egp), 0) from public.orders
                   where created_at >= v_week_start and status not in ('canceled', 'returned')),
    'month_orders', (select count(*) from public.orders
                     where created_at >= v_month_start and status not in ('canceled', 'returned')),
    'month_value', (select coalesce(sum(total_egp), 0) from public.orders
                    where created_at >= v_month_start and status not in ('canceled', 'returned')),
    'all_orders', (select count(*) from public.orders
                   where status not in ('canceled', 'returned')),
    'all_value', (select coalesce(sum(total_egp), 0) from public.orders
                  where status not in ('canceled', 'returned')),
    'governorates', (
      select coalesce(jsonb_agg(g order by g.orders desc), '[]'::jsonb)
      from (
        select coalesce(nullif(btrim(governorate), ''), 'غير محدد') as governorate,
               count(*) as orders,
               coalesce(sum(total_egp), 0) as value
        from public.orders
        where status not in ('canceled', 'returned')
        group by 1
        order by count(*) desc
        limit 10
      ) g
    ),
    'top_products', (
      select coalesce(jsonb_agg(p order by p.quantity desc), '[]'::jsonb)
      from (
        select oi.sku,
               max(oi.name_snapshot) as name,
               sum(oi.quantity) as quantity,
               coalesce(sum(oi.quantity * oi.unit_price_egp), 0) as value
        from public.order_items oi
        join public.orders o on o.id = oi.order_id
        where o.status not in ('canceled', 'returned')
        group by oi.sku
        order by sum(oi.quantity) desc
        limit 10
      ) p
    )
  ) into v;

  return v;
end;
$$;

revoke all on function public.desk_sales() from public;
grant execute on function public.desk_sales() to authenticated;

-- "طلبات النهارده" counts the orders that came in; the money line counts what
-- the shop kept.
create or replace function public.desk_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v jsonb;
  v_today date := (now() at time zone 'Africa/Cairo')::date;
begin
  if not public.is_store_owner() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'today_orders', count(*) filter (
      where (o.created_at at time zone 'Africa/Cairo')::date = v_today),
    'today_value', coalesce(sum(o.total_egp) filter (
      where (o.created_at at time zone 'Africa/Cairo')::date = v_today
        and o.status not in ('canceled', 'returned')), 0),
    'pending_orders', count(*) filter (where o.status = 'pending'),
    'total_orders', count(*),
    'zero_stock', (select count(*) from public.products
                    where is_active and coalesce(stock, 0) = 0),
    'low_stock', (select count(*) from public.products
                   where is_active and coalesce(stock, 0) between 1 and 5),
    'low_threshold', 5
  )
  into v
  from public.orders o;

  return v;
end;
$$;

revoke all on function public.desk_summary() from public;
grant execute on function public.desk_summary() to authenticated;

-- The "most bought" row is built from orders the customers kept.
create or replace function public.home_bestsellers(p_limit integer default 8)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_limit int := greatest(1, least(coalesce(p_limit, 8), 24));
  v_skus text[] := '{}';
  v_basis text := 'picks';
  v_orders int := 0;
  v_units int := 0;
begin
  -- A "most bought" claim needs a real history behind it. One or two orders is
  -- noise, not a ranking, so the row only claims sales once the shop has at
  -- least 10 non-cancelled orders and 30 units sold.
  select count(distinct o.id), coalesce(sum(i.quantity), 0)::int
    into v_orders, v_units
  from public.order_items i
  join public.orders o on o.id = i.order_id
  where o.status not in ('canceled', 'returned');

  if v_orders >= 10 and v_units >= 30 then
    select coalesce(array_agg(s.sku order by s.units desc, s.sku), '{}')
      into v_skus
    from (
      select i.sku, sum(i.quantity)::int as units
      from public.order_items i
      join public.orders o on o.id = i.order_id
      join public.products p on p.sku = i.sku
      where o.status not in ('canceled', 'returned')
        and p.is_active
        and coalesce(p.price_egp, 0) > 0
        and coalesce(p.stock, 0) > 0
      group by i.sku
      order by units desc, i.sku
      limit v_limit
    ) s;
    if coalesce(array_length(v_skus, 1), 0) > 0 then
      v_basis := 'sales';
    end if;
  end if;

  -- Nothing to rank yet: one well-photographed product per category, biggest
  -- categories first. No pick is ever mixed into a sales row.
  if v_basis = 'picks' then
    v_skus := array(
      select pick.sku
      from (
        select distinct on (p.category_slug)
          p.sku,
          p.category_slug,
          (select count(*) from public.product_images pi where pi.product_id = p.id) as gallery
        from public.products p
        where p.is_active
          and coalesce(p.price_egp, 0) > 0
          and coalesce(p.stock, 0) > 0
        order by p.category_slug, gallery desc, p.price_egp desc, p.sku
      ) pick
      order by (
        select count(*) from public.products c
        where c.category_slug = pick.category_slug and c.is_active
      ) desc, pick.category_slug
      limit v_limit
    );
  end if;

  return jsonb_build_object(
    'basis', v_basis,
    'items', coalesce((
      select jsonb_agg(public.product_json(p) order by u.ord)
      from unnest(v_skus) with ordinality as u(sku, ord)
      join public.products p on p.sku = u.sku
    ), '[]'::jsonb)
  );
end $$;
