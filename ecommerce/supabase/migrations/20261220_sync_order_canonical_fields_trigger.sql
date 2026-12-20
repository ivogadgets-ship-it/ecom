-- Permanent fix for order Data Health:
-- Keeps paired legacy/canonical columns in public.orders automatically in sync
-- on every INSERT and UPDATE, plus a one-time backfill for existing rows.

create or replace function public.sync_order_canonical_columns()
returns trigger
language plpgsql
as $$
begin
  -- 1. Fulfillment: status <-> fulfillment_status
  if tg_op = 'INSERT' then
    new.status := coalesce(nullif(new.status, ''), nullif(new.fulfillment_status, ''), 'pending');
    new.fulfillment_status := new.status;
  elsif new.status is distinct from old.status and new.fulfillment_status is not distinct from old.fulfillment_status then
    new.fulfillment_status := new.status;
  elsif new.fulfillment_status is distinct from old.fulfillment_status and new.status is not distinct from old.status then
    new.status := new.fulfillment_status;
  elsif new.status is distinct from new.fulfillment_status then
    new.fulfillment_status := coalesce(nullif(new.status, ''), new.fulfillment_status);
    new.status := new.fulfillment_status;
  end if;

  -- 2. Payment: payment_status <-> financial_status
  if tg_op = 'INSERT' then
    new.financial_status := coalesce(nullif(new.financial_status, ''), nullif(new.payment_status, ''), 'pending');
    new.payment_status := new.financial_status;
  elsif new.financial_status is distinct from old.financial_status and new.payment_status is not distinct from old.payment_status then
    new.payment_status := new.financial_status;
  elsif new.payment_status is distinct from old.payment_status and new.financial_status is not distinct from old.financial_status then
    new.financial_status := new.payment_status;
  elsif new.payment_status is distinct from new.financial_status then
    new.payment_status := coalesce(nullif(new.financial_status, ''), new.payment_status);
    new.financial_status := new.payment_status;
  end if;

  -- 3. Totals: grand_total <-> total_amount
  if tg_op = 'INSERT' then
    if coalesce(new.grand_total, 0) > 0 and coalesce(new.total_amount, 0) = 0 then
      new.total_amount := new.grand_total;
    elsif coalesce(new.total_amount, 0) > 0 and coalesce(new.grand_total, 0) = 0 then
      new.grand_total := new.total_amount;
    elsif new.grand_total is not null and new.total_amount is null then
      new.total_amount := new.grand_total;
    elsif new.total_amount is not null and new.grand_total is null then
      new.grand_total := new.total_amount;
    end if;
  elsif new.grand_total is distinct from old.grand_total and new.total_amount is not distinct from old.total_amount then
    new.total_amount := new.grand_total;
  elsif new.total_amount is distinct from old.total_amount and new.grand_total is not distinct from old.grand_total then
    new.grand_total := new.total_amount;
  end if;

  -- 4. Channel: sales_channel <-> order_type
  if tg_op = 'INSERT' then
    new.sales_channel := coalesce(nullif(new.sales_channel, ''), nullif(new.order_type, ''), 'online');
    new.order_type := new.sales_channel;
  elsif new.sales_channel is distinct from old.sales_channel and new.order_type is not distinct from old.order_type then
    new.order_type := new.sales_channel;
  elsif new.order_type is distinct from old.order_type and new.sales_channel is not distinct from old.sales_channel then
    new.sales_channel := new.order_type;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_order_canonical_columns on public.orders;

create trigger trg_sync_order_canonical_columns
before insert or update on public.orders
for each row
execute function public.sync_order_canonical_columns();

-- One-time backfill for existing orders
update public.orders
set
  fulfillment_status = coalesce(nullif(status, ''), nullif(fulfillment_status, ''), 'pending'),
  status             = coalesce(nullif(status, ''), nullif(fulfillment_status, ''), 'pending'),
  payment_status     = coalesce(nullif(financial_status, ''), nullif(payment_status, ''), 'unpaid'),
  financial_status   = coalesce(nullif(financial_status, ''), nullif(payment_status, ''), 'unpaid'),
  total_amount       = case when coalesce(total_amount, 0) = 0 then coalesce(grand_total, 0) else total_amount end,
  grand_total        = case when coalesce(grand_total, 0) = 0 then coalesce(total_amount, 0) else grand_total end,
  sales_channel      = coalesce(nullif(sales_channel, ''), nullif(order_type, ''), 'online'),
  order_type         = coalesce(nullif(sales_channel, ''), nullif(order_type, ''), 'online')
where
  status is distinct from fulfillment_status
  or payment_status is distinct from financial_status
  or total_amount is distinct from grand_total
  or sales_channel is distinct from order_type;
