-- The day's numbers are not enough: he wants to see the week, the month, where
-- the orders come from and what sells.
--
-- Everything is read from the orders and order_items already stored, so there is
-- no new data to keep in step. Cancelled orders are left out of every figure.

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
                    where created_at >= v_week_start and status <> 'canceled'),
    'week_value', (select coalesce(sum(total_egp), 0) from public.orders
                   where created_at >= v_week_start and status <> 'canceled'),
    'month_orders', (select count(*) from public.orders
                     where created_at >= v_month_start and status <> 'canceled'),
    'month_value', (select coalesce(sum(total_egp), 0) from public.orders
                    where created_at >= v_month_start and status <> 'canceled'),
    'all_orders', (select count(*) from public.orders where status <> 'canceled'),
    'all_value', (select coalesce(sum(total_egp), 0) from public.orders
                  where status <> 'canceled'),
    'governorates', (
      select coalesce(jsonb_agg(g order by g.orders desc), '[]'::jsonb)
      from (
        select coalesce(nullif(btrim(governorate), ''), 'غير محدد') as governorate,
               count(*) as orders,
               coalesce(sum(total_egp), 0) as value
        from public.orders
        where status <> 'canceled'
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
        where o.status <> 'canceled'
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
