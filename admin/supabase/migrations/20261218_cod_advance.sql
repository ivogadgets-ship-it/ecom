-- Cash on Delivery with a small online advance (safe to re-run).
-- The customer pays the advance via Razorpay; the rest is collected by the courier.
-- After the advance, payment_status / financial_status = 'partially_paid'.
-- Staff mark the order 'paid' in the admin once the courier remits the balance.

alter table public.orders
  add column if not exists cod_advance_amount numeric(12,2) not null default 0,
  add column if not exists cod_balance_amount numeric(12,2) not null default 0;

comment on column public.orders.cod_advance_amount is 'COD: amount prepaid online to confirm the order.';
comment on column public.orders.cod_balance_amount is 'COD: amount the courier collects on delivery.';

create index if not exists idx_orders_cod_pending
  on public.orders (created_at desc)
  where payment_status = 'partially_paid';

-- Payment completion: commit stock and mark the order paid, or 'partially_paid' for COD.
create or replace function public.complete_order_payment(p_order_id uuid) returns text
    language plpgsql
    as $$
declare
  order_row record;
  item_row record;
  inventory_row record;
  next_payment_status text;
begin
  select id, payment_status, financial_status, payment_method, cod_balance_amount
  into order_row
  from public.orders
  where id = p_order_id
  for update;

  if order_row.id is null then
    raise exception 'Order not found.';
  end if;

  if lower(coalesce(order_row.payment_status, order_row.financial_status, '')) in ('paid', 'partially_paid') then
    return 'already_paid';
  end if;

  for item_row in
    select variant_id, sum(quantity)::integer as quantity
    from public.order_items
    where order_id = p_order_id
      and variant_id is not null
    group by variant_id
  loop
    select id, location_id, available_quantity, reserved_quantity
    into inventory_row
    from public.inventory_items
    where variant_id = item_row.variant_id
    order by updated_at asc, id asc
    limit 1
    for update;

    if inventory_row.id is null then
      raise exception 'Inventory not found for variant %', item_row.variant_id;
    end if;

    insert into public.inventory_movements (variant_id, location_id, quantity, movement_type, reference_id)
    values (item_row.variant_id, inventory_row.location_id, -item_row.quantity, 'sale', p_order_id);

    update public.inventory_items
    set available_quantity = greatest(coalesce(available_quantity, 0) - item_row.quantity, 0),
        reserved_quantity = greatest(coalesce(reserved_quantity, 0) - item_row.quantity, 0),
        updated_at = now()
    where id = inventory_row.id;
  end loop;

  next_payment_status := case
    when upper(coalesce(order_row.payment_method, '')) = 'COD' and coalesce(order_row.cod_balance_amount, 0) > 0
      then 'partially_paid'
    else 'paid'
  end;

  update public.orders
  set payment_status = next_payment_status,
      financial_status = next_payment_status,
      status = 'processing',
      fulfillment_status = 'processing',
      updated_at = now()
  where id = p_order_id;

  update public.preorders
  set status = 'fulfilled'
  where order_id = p_order_id
    and coalesce(status, '') <> 'cancelled';

  return 'paid';
end;
$$;

-- A COD order whose advance is paid also closes its saved checkout session.
create or replace function public.complete_checkout_session_on_order_paid() returns trigger
    language plpgsql security definer
    set search_path to 'public'
    as $$
begin
  if lower(coalesce(new.financial_status, '')) in ('paid', 'partially_paid')
     and lower(coalesce(old.financial_status, '')) not in ('paid', 'partially_paid') then
    update public.checkout_sessions
       set status = 'completed',
           completed_at = now(),
           updated_at = now()
     where order_id = new.id
       and status = 'open';
  end if;

  return new;
end;
$$;
