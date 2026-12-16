-- =====================================================================
-- gadget.ivo — FULL DATABASE SCHEMA (Supabase / PostgreSQL)
-- =====================================================================
-- One file that creates the complete database for the storefront
-- (ecommerce/) and the admin (admin/) on a NEW, EMPTY Supabase project.
--
-- How to run:
--   Supabase Dashboard -> SQL Editor -> New query -> paste this file -> Run.
--
-- Sections:
--   1. Tables, sequences, functions, triggers, indexes
--   2. Auth hook (creates a public.users row for every new sign-up)
--   3. Security (row level security policies)
--   4. Grants
--   5. Seed data (roles, permissions, settings, warehouse, categories)
--   6. Make yourself admin (run after you sign up)
--
-- Built from admin/supabase/schema.sql + every migration, replayed in
-- order and verified against all tables, columns and RPCs used by the code.
-- Do NOT run this on the old database that already has these tables.
-- =====================================================================

create extension if not exists pgcrypto;
set search_path = public;
set check_function_bodies = false;  -- functions are created before the tables they read

-- =====================================================================
-- 1. TABLES, SEQUENCES, FUNCTIONS, TRIGGERS, INDEXES
-- =====================================================================

--
--

--
-- Name: complete_checkout_session_on_order_paid(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION public.complete_checkout_session_on_order_paid() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if lower(coalesce(new.financial_status, '')) = 'paid'
     and lower(coalesce(old.financial_status, '')) <> 'paid' then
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

--
-- Name: complete_order_payment(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION public.complete_order_payment(p_order_id uuid) RETURNS text
    LANGUAGE plpgsql
    AS $$
declare
  order_row record;
  item_row record;
  inventory_row record;
begin
  select id, payment_status, financial_status
  into order_row
  from public.orders
  where id = p_order_id
  for update;

  if order_row.id is null then
    raise exception 'Order not found.';
  end if;

  if lower(coalesce(order_row.payment_status, order_row.financial_status, '')) = 'paid' then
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

  update public.orders
  set payment_status = 'paid',
      financial_status = 'paid',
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

--
-- Name: generate_sku(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION public.generate_sku() RETURNS text
    LANGUAGE plpgsql
    AS $$
declare
  next_id integer;
begin
  next_id := nextval('sku_sequence');
  return 'CF' || lpad(next_id::text, 6, '0');
end;
$$;

--
-- Name: get_admin_dashboard_summary(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION public.get_admin_dashboard_summary() RETURNS TABLE(products_count bigint, orders_count bigint, users_count bigint, revenue_ytd numeric)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
declare
    amount_expr text;
    status_expr text;
    sql text;
begin
    select
        case
            when exists (
                select 1
                from information_schema.columns
                where table_schema = 'public'
                  and table_name = 'orders'
                  and column_name = 'total_amount'
            ) then 'coalesce(total_amount, 0)'
            else 'coalesce(grand_total, 0)'
        end,
        case
            when exists (
                select 1
                from information_schema.columns
                where table_schema = 'public'
                  and table_name = 'orders'
                  and column_name = 'payment_status'
            ) then 'lower(coalesce(payment_status, ''''))'
            else 'lower(coalesce(financial_status, ''''))'
        end
    into amount_expr, status_expr;

    sql := format(
        $query$
            select
                (select count(*)::bigint from public.products) as products_count,
                (select count(*)::bigint from public.orders) as orders_count,
                (select count(*)::bigint from public.users) as users_count,
                (
                    select coalesce(sum(%1$s), 0)::numeric
                    from public.orders
                    where %2$s = 'paid'
                      and created_at >= date_trunc('year', now())
                ) as revenue_ytd
        $query$,
        amount_expr,
        status_expr
    );

    return query execute sql;
end;
$_$;

--
-- Name: get_checkout_recovery_stats(integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION public.get_checkout_recovery_stats(p_days integer DEFAULT 30, p_idle_minutes integer DEFAULT 30) RETURNS TABLE(abandoned_count bigint, abandoned_value numeric, recovered_count bigint, recovered_value numeric)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select
    count(*) filter (
      where status = 'open'
        and updated_at < now() - make_interval(mins => p_idle_minutes)
    ) as abandoned_count,
    coalesce(sum(subtotal) filter (
      where status = 'open'
        and updated_at < now() - make_interval(mins => p_idle_minutes)
    ), 0) as abandoned_value,
    count(*) filter (
      where status = 'completed' and recovered_at is not null
    ) as recovered_count,
    coalesce(sum(subtotal) filter (
      where status = 'completed' and recovered_at is not null
    ), 0) as recovered_value
  from public.checkout_sessions
  where created_at >= now() - make_interval(days => p_days)
    and (email is not null or phone is not null);
$$;

--
-- Name: get_financial_chart(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION public.get_financial_chart(p_period text DEFAULT 'daily'::text) RETURNS TABLE(date_key text, label text, revenue numeric, expense numeric)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
declare
    amount_expr text;
    status_expr text;
    bucket_expr text;
    start_expr text;
    sql text;
begin
    select
        case
            when exists (
                select 1
                from information_schema.columns
                where table_schema = 'public'
                  and table_name = 'orders'
                  and column_name = 'total_amount'
            ) then 'coalesce(orders.total_amount, 0)'
            else 'coalesce(orders.grand_total, 0)'
        end,
        case
            when exists (
                select 1
                from information_schema.columns
                where table_schema = 'public'
                  and table_name = 'orders'
                  and column_name = 'payment_status'
            ) then 'lower(coalesce(orders.payment_status, ''''))'
            else 'lower(coalesce(orders.financial_status, ''''))'
        end
    into amount_expr, status_expr;

    bucket_expr := case
        when p_period = 'daily' then 'day'
        when p_period = 'monthly' then 'month'
        else 'year'
    end;

    start_expr := case
        when p_period = 'daily' then 'now() - interval ''30 days'''
        when p_period = 'monthly' then 'now() - interval ''1 year'''
        else 'null'
    end;

    sql := format(
        $query$
            with config as (
                select %1$L::text as bucket, %2$s as start_at
            ),
            revenue_rows as (
                select
                    date_trunc(config.bucket, orders.created_at) as bucket_at,
                    sum(%3$s)::numeric as revenue
                from public.orders
                cross join config
                where %4$s = 'paid'
                  and (config.start_at is null or orders.created_at >= config.start_at)
                group by 1
            ),
            expense_rows as (
                select
                    date_trunc(config.bucket, expenses.expense_date::timestamp) as bucket_at,
                    sum(coalesce(expenses.amount, 0))::numeric as expense
                from public.expenses
                cross join config
                where config.start_at is null or expenses.expense_date::timestamp >= config.start_at
                group by 1
            ),
            buckets as (
                select
                    coalesce(revenue_rows.bucket_at, expense_rows.bucket_at) as bucket_at,
                    coalesce(revenue_rows.revenue, 0)::numeric as revenue,
                    coalesce(expense_rows.expense, 0)::numeric as expense
                from revenue_rows
                full outer join expense_rows on revenue_rows.bucket_at = expense_rows.bucket_at
            )
            select
                case
                    when %1$L = 'day' then to_char(bucket_at, 'YYYY-MM-DD')
                    when %1$L = 'month' then to_char(bucket_at, 'YYYY-MM')
                    else to_char(bucket_at, 'YYYY')
                end as date_key,
                case
                    when %1$L = 'day' then to_char(bucket_at, 'DD Mon')
                    when %1$L = 'month' then to_char(bucket_at, 'Mon YY')
                    else to_char(bucket_at, 'YYYY')
                end as label,
                revenue,
                expense
            from buckets
            order by bucket_at asc
        $query$,
        bucket_expr,
        start_expr,
        amount_expr,
        status_expr
    );

    return query execute sql;
end;
$_$;

--
-- Name: get_inventory_stats(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION public.get_inventory_stats() RETURNS TABLE(total_items bigint, low_stock bigint, out_of_stock bigint)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
    with variant_totals as (
        select count(*)::bigint as total_items
        from public.product_variants
    ),
    inventory_totals as (
        select
            count(*) filter (where coalesce(available_quantity, 0) = 0)::bigint as out_of_stock,
            count(*) filter (
                where coalesce(available_quantity, 0) > 0
                  and coalesce(available_quantity, 0) <= coalesce(reorder_point, 10)
            )::bigint as low_stock
        from public.inventory_items
    )
    select
        variant_totals.total_items,
        inventory_totals.low_stock,
        inventory_totals.out_of_stock
    from variant_totals
    cross join inventory_totals;
$$;

--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  insert into public.users (id, full_name, role_id, email)
  values (
    new.id,
    new.raw_user_meta_data->>'full_name',
    (select id from public.roles where name = 'user'),
    new.email
  )
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

--
-- Name: release_stock(uuid, integer, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION public.release_stock(p_variant_id uuid, p_qty integer, p_reference uuid DEFAULT NULL::uuid) RETURNS boolean
    LANGUAGE plpgsql
    AS $$
declare
  inventory_row record;
  release_qty integer;
begin
  if p_qty is null or p_qty <= 0 then
    return true;
  end if;

  select id, location_id, reserved_quantity
  into inventory_row
  from public.inventory_items
  where variant_id = p_variant_id
  order by updated_at asc, id asc
  limit 1
  for update;

  if inventory_row.id is null then
    raise exception 'Inventory not found for variant %', p_variant_id;
  end if;

  release_qty := least(coalesce(inventory_row.reserved_quantity, 0), p_qty);

  update public.inventory_items
  set reserved_quantity = greatest(coalesce(reserved_quantity, 0) - release_qty, 0),
      updated_at = now()
  where id = inventory_row.id;

  insert into public.inventory_movements (variant_id, location_id, quantity, movement_type, reference_id)
  values (p_variant_id, inventory_row.location_id, release_qty, 'release', p_reference);

  return true;
end;
$$;

--
-- Name: reserve_stock(uuid, integer, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION public.reserve_stock(p_variant_id uuid, p_qty integer, p_reference uuid DEFAULT NULL::uuid) RETURNS boolean
    LANGUAGE plpgsql
    AS $$
declare
  inventory_row record;
begin
  if p_qty is null or p_qty <= 0 then
    return true;
  end if;

  select id, location_id, available_quantity, reserved_quantity
  into inventory_row
  from public.inventory_items
  where variant_id = p_variant_id
  order by updated_at asc, id asc
  limit 1
  for update;

  if inventory_row.id is null then
    raise exception 'Inventory not found for variant %', p_variant_id;
  end if;

  if coalesce(inventory_row.available_quantity, 0) - coalesce(inventory_row.reserved_quantity, 0) < p_qty then
    return false;
  end if;

  update public.inventory_items
  set reserved_quantity = coalesce(reserved_quantity, 0) + p_qty,
      updated_at = now()
  where id = inventory_row.id;

  insert into public.inventory_movements (variant_id, location_id, quantity, movement_type, reference_id)
  values (p_variant_id, inventory_row.location_id, -p_qty, 'reservation', p_reference);

  return true;
end;
$$;

--
-- Name: app_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.app_settings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_name text DEFAULT 'gadget.ivo'::text,
    store_email text,
    store_phone text,
    store_address text,
    store_currency text DEFAULT 'INR'::text,
    tax_rate numeric(5,2) DEFAULT 18.00,
    gstin text,
    logo_url text,
    updated_at timestamp with time zone DEFAULT now(),
    hero_badge_text text DEFAULT 'gadget.ivo'::text,
    hero_title text DEFAULT 'Tech You Can Trust'::text,
    hero_highlight_text text DEFAULT 'Genuine. Warranty Backed.'::text,
    hero_description text DEFAULT 'Smartphones, earbuds, smartwatches, chargers and accessories, sealed, genuine and shipped fast across India.'::text,
    hero_cta_label text DEFAULT 'Shop All Collections'::text,
    hero_cta_href text DEFAULT '/category'::text,
    hero_image_url text DEFAULT '/images/placeholders/hero-editorial.svg'::text,
    promise_kicker_text text DEFAULT 'The gadget.ivo Promise'::text,
    promise_title text DEFAULT 'Genuine Gadgets. Real Support.'::text,
    promise_description text DEFAULT 'Every product at gadget.ivo is sourced from authorised distributors, quality-checked before dispatch and backed by warranty. Have a question? Our team is one WhatsApp message away.'::text,
    promise_image_url text DEFAULT '/images/placeholders/brand-story.svg'::text,
    homepage_slides jsonb DEFAULT '[]'::jsonb,
    announcement_bar_enabled boolean DEFAULT false,
    announcement_text text,
    announcement_link_label text,
    announcement_link_href text,
    announcement_background text DEFAULT '#000000'::text,
    announcement_text_color text DEFAULT '#FFFFFF'::text,
    free_shipping_threshold numeric(12,2) DEFAULT 999,
    kerala_shipping_charge numeric(12,2) DEFAULT 69,
    other_states_shipping_charge numeric(12,2) DEFAULT 69,
    invoice_template jsonb DEFAULT jsonb_build_object('layout', 'modern', 'accentColor', '#000000', 'surfaceColor', '#f5f5f5', 'headerLabel', 'Order Invoice', 'heroTitle', 'Thanks for shopping with us', 'heroMessage', 'Welcome to gadget.ivo. Discover the latest gadgets and enjoy every purchase.', 'footerNote', 'Thank you for shopping with gadget.ivo.', 'termsTitle', 'Terms & Notes', 'termsBody', 'Products are covered by brand or seller warranty. Replacements for damaged, wrong or DOA items as per store policy.', 'showPaymentStatus', true, 'showCustomerType', true, 'showNotes', true),
    promise_cta_label text DEFAULT 'Shop New Arrivals'::text,
    promise_cta_href text DEFAULT '/products?sort=new'::text,
    promise_secondary_cta_label text DEFAULT 'Our Story'::text,
    promise_secondary_cta_href text DEFAULT '/about'::text,
    category_showcase jsonb DEFAULT jsonb_build_object('sectionTitle', 'Shop by Category', 'mode', 'categories_only', 'promoCard', jsonb_build_object('name', 'Under ₹999', 'href', '/products?maxPrice=999', 'description', 'Chargers, cables, cases and everyday add-ons under ₹999.', 'image', '/images/placeholders/cat-accessories.svg'), 'customCards', '[]'::jsonb)
);

--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    actor_id uuid,
    action text NOT NULL,
    entity_type text NOT NULL,
    entity_id text NOT NULL,
    before jsonb,
    after jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: cart_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cart_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    customer_id uuid,
    variant_id uuid,
    quantity integer,
    created_at timestamp with time zone DEFAULT now()
);

--
-- Name: categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    description text,
    image_url text,
    parent_id uuid,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    banner_kicker text,
    banner_title text,
    banner_description text,
    banner_image_url text,
    banner_mobile_image_url text
);

--
-- Name: checkout_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.checkout_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    token uuid DEFAULT gen_random_uuid() NOT NULL,
    status text DEFAULT 'open'::text NOT NULL,
    user_id uuid,
    customer_id uuid,
    email text,
    phone text,
    full_name text,
    shipping_address jsonb DEFAULT '{}'::jsonb NOT NULL,
    items jsonb DEFAULT '[]'::jsonb NOT NULL,
    item_count integer DEFAULT 0 NOT NULL,
    subtotal numeric(12,2) DEFAULT 0 NOT NULL,
    coupon_code text,
    order_id uuid,
    recovery_emails_sent integer DEFAULT 0 NOT NULL,
    last_recovery_email_at timestamp with time zone,
    recovered_at timestamp with time zone,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT checkout_sessions_status_check CHECK ((status = ANY (ARRAY['open'::text, 'completed'::text])))
);

--
-- Name: coupon_usages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coupon_usages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    coupon_id uuid,
    order_id uuid,
    user_id uuid,
    used_at timestamp with time zone DEFAULT now()
);

--
-- Name: coupons; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coupons (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code text NOT NULL,
    description text,
    discount_amount numeric DEFAULT 0 NOT NULL,
    discount_percent numeric,
    max_uses integer,
    uses integer DEFAULT 0 NOT NULL,
    starts_at timestamp with time zone,
    expires_at timestamp with time zone,
    stackable boolean DEFAULT false NOT NULL,
    min_order_value numeric DEFAULT 0,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    discount_type text DEFAULT 'fixed'::text,
    discount_value numeric DEFAULT 0,
    max_discount numeric,
    usage_limit integer,
    used_count integer DEFAULT 0,
    is_active boolean DEFAULT true,
    CONSTRAINT coupons_discount_amount_check CHECK ((discount_amount >= (0)::numeric)),
    CONSTRAINT coupons_discount_percent_check CHECK (((discount_percent >= (0)::numeric) AND (discount_percent <= (100)::numeric))),
    CONSTRAINT coupons_max_uses_check CHECK ((max_uses >= 0))
);

--
-- Name: customer_addresses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.customer_addresses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    customer_id uuid,
    full_name text,
    phone text,
    address_line text,
    city text,
    state text,
    pincode text,
    is_default boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now()
);

--
-- Name: customers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.customers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    first_name text,
    last_name text,
    email text,
    phone text,
    addresses jsonb DEFAULT '[]'::jsonb,
    preferences jsonb DEFAULT '{}'::jsonb,
    total_spent numeric DEFAULT 0,
    orders_count integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

--
-- Name: expenses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.expenses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    amount numeric(12,2) NOT NULL,
    category text,
    description text,
    expense_date date NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);

--
-- Name: inventory_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.inventory_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    variant_id uuid,
    location_id uuid,
    available_quantity integer DEFAULT 0,
    reserved_quantity integer DEFAULT 0,
    updated_at timestamp with time zone DEFAULT now(),
    reorder_point integer DEFAULT 10,
    bin_location text,
    batch_number text,
    expiry_date date
);

--
-- Name: inventory_movements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.inventory_movements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    variant_id uuid,
    location_id uuid,
    quantity integer NOT NULL,
    movement_type text,
    reference_id uuid,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT inventory_movements_movement_type_check CHECK ((movement_type = ANY (ARRAY['sale'::text, 'purchase'::text, 'return'::text, 'adjustment'::text, 'transfer'::text, 'reservation'::text, 'release'::text])))
);

--
-- Name: locations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.locations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now()
);

--
-- Name: order_addresses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_addresses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid,
    full_name text,
    phone text,
    address_line text,
    city text,
    state text,
    pincode text,
    created_at timestamp with time zone DEFAULT now()
);

--
-- Name: order_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid,
    variant_id uuid,
    title text,
    sku text,
    product_slug text,
    image_url text,
    variant_title text,
    variant_options jsonb DEFAULT '[]'::jsonb,
    quantity integer NOT NULL,
    unit_price numeric(12,2) NOT NULL,
    total_price numeric(12,2) NOT NULL,
    discount_amount numeric(12,2) DEFAULT 0
);

--
-- Name: orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.orders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_number bigint NOT NULL,
    sales_channel text DEFAULT 'online'::text,
    user_id uuid,
    guest_email text,
    financial_status text,
    fulfillment_status text,
    subtotal numeric(12,2),
    discount_total numeric(12,2),
    tax_total numeric(12,2),
    shipping_total numeric(12,2),
    grand_total numeric(12,2),
    payment_request_token text,
    payment_request_created_at timestamp with time zone,
    currency text DEFAULT 'INR'::text,
    created_at timestamp with time zone DEFAULT now(),
    discount_amount numeric DEFAULT 0,
    tax_amount numeric DEFAULT 0,
    payment_method text DEFAULT 'Card'::text,
    order_type text DEFAULT 'online'::text,
    notes text,
    customer_id uuid,
    guest_phone text,
    payment_status text DEFAULT 'unpaid'::text,
    status text DEFAULT 'pending'::text,
    total_amount numeric(12,2) DEFAULT 0,
    updated_at timestamp with time zone DEFAULT now(),
    tags text[] DEFAULT '{}'::text[],
    shipping_address jsonb DEFAULT '{}'::jsonb,
    billing_address jsonb DEFAULT '{}'::jsonb,
    courier text,
    shipped_at timestamp with time zone,
    delivered_at timestamp with time zone,
    delivery_notes text,
    guest_name text,
    shipping_charge numeric DEFAULT 0,
    delivery_status text,
    tracking_id text
);

--
-- Name: orders_order_number_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.orders_order_number_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

--
-- Name: orders_order_number_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.orders_order_number_seq OWNED BY public.orders.order_number;

--
-- Name: payment_request_deliveries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payment_request_deliveries (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    channel text NOT NULL,
    provider text NOT NULL,
    recipient text DEFAULT ''::text NOT NULL,
    payment_url text NOT NULL,
    status text NOT NULL,
    provider_reference text,
    error_message text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT payment_request_deliveries_channel_check CHECK ((channel = ANY (ARRAY['email'::text, 'sms'::text]))),
    CONSTRAINT payment_request_deliveries_status_check CHECK ((status = ANY (ARRAY['processing'::text, 'sent'::text, 'failed'::text])))
);

--
-- Name: payments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid,
    provider text,
    provider_reference text,
    amount numeric(12,2),
    status text,
    created_at timestamp with time zone DEFAULT now()
);

--
-- Name: permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.permissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    key text NOT NULL,
    description text
);

--
-- Name: preorders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.preorders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    customer_id uuid,
    variant_id uuid,
    order_id uuid,
    product_title text,
    product_slug text,
    image_url text,
    variant_title text,
    variant_options jsonb DEFAULT '[]'::jsonb,
    unit_price numeric(12,2),
    quantity integer DEFAULT 1 NOT NULL,
    status text DEFAULT 'pending'::text,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT preorders_quantity_range_check CHECK (((quantity >= 1) AND (quantity <= 10)))
);

--
-- Name: product_features; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_features (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    product_id uuid,
    feature_text text
);

--
-- Name: product_media; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_media (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    product_id uuid,
    media_url text NOT NULL,
    media_type text DEFAULT 'image'::text,
    "position" integer DEFAULT 1,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT product_media_media_type_check CHECK ((media_type = ANY (ARRAY['image'::text, 'video'::text])))
);

--
-- Name: product_option_values; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_option_values (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    option_id uuid,
    value text NOT NULL,
    "position" integer DEFAULT 1
);

--
-- Name: product_options; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_options (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    product_id uuid,
    name text NOT NULL,
    "position" integer DEFAULT 1
);

--
-- Name: product_tags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_tags (
    product_id uuid NOT NULL,
    tag_id uuid NOT NULL
);

--
-- Name: product_variants; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_variants (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    product_id uuid,
    title text DEFAULT 'Default Variant'::text,
    option_signature text,
    sellable_status text DEFAULT 'draft'::text,
    is_default boolean DEFAULT false,
    variant_rank integer DEFAULT 0,
    sku text DEFAULT public.generate_sku() NOT NULL,
    barcode text,
    price numeric(12,2) NOT NULL,
    compare_at_price numeric(12,2),
    cost_price numeric(12,2),
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    weight_value numeric,
    weight_unit text DEFAULT 'kg'::text,
    dimension_length numeric,
    dimension_width numeric,
    dimension_height numeric,
    dimension_unit text DEFAULT 'cm'::text,
    allow_preorder boolean DEFAULT false,
    CONSTRAINT product_variants_sellable_status_check CHECK ((sellable_status = ANY (ARRAY['draft'::text, 'sellable'::text, 'hidden'::text, 'archived'::text])))
);

--
-- Name: products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.products (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    slug text NOT NULL,
    description text,
    category_id uuid,
    tags text[],
    status text DEFAULT 'draft'::text,
    seo_title text,
    seo_description text,
    brand text,
    hs_code text,
    origin_country text,
    material text,
    care_instructions text,
    features text[],
    is_featured boolean DEFAULT false,
    rating numeric DEFAULT 0,
    review_count integer DEFAULT 0,
    gender text,
    collection text,
    is_customizable boolean DEFAULT false,
    customization_template jsonb DEFAULT '{}'::jsonb,
    warranty_period text,
    shipping_class text DEFAULT 'standard'::text,
    return_policy text,
    is_free_delivery boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    product_type text,
    vendor text,
    CONSTRAINT products_gender_check CHECK ((gender = ANY (ARRAY['Men'::text, 'Women'::text, 'Kids'::text, 'Unisex'::text]))),
    CONSTRAINT products_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'active'::text, 'archived'::text])))
);

--
-- Name: purchase_order_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.purchase_order_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    purchase_order_id uuid,
    variant_id uuid,
    quantity integer NOT NULL,
    unit_cost numeric(12,2) NOT NULL,
    total_cost numeric(12,2) NOT NULL,
    received_quantity integer DEFAULT 0
);

--
-- Name: purchase_orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.purchase_orders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_number bigint NOT NULL,
    supplier_id uuid,
    status text DEFAULT 'draft'::text,
    total_amount numeric(12,2) DEFAULT 0,
    expected_date date,
    notes text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT purchase_orders_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'ordered'::text, 'received'::text, 'cancelled'::text])))
);

--
-- Name: purchase_orders_order_number_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.purchase_orders_order_number_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

--
-- Name: purchase_orders_order_number_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.purchase_orders_order_number_seq OWNED BY public.purchase_orders.order_number;

--
-- Name: refunds; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.refunds (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    amount numeric NOT NULL,
    reason text,
    restocked boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT refunds_amount_check CHECK ((amount >= (0)::numeric))
);

--
-- Name: reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reviews (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    product_id uuid NOT NULL,
    user_id uuid,
    rating integer,
    title text,
    body text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    customer_id uuid,
    comment text,
    CONSTRAINT reviews_rating_check CHECK (((rating >= 1) AND (rating <= 5))),
    CONSTRAINT reviews_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'spam'::text])))
);

--
-- Name: role_permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.role_permissions (
    role_id uuid NOT NULL,
    permission_id uuid NOT NULL
);

--
-- Name: roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);

--
-- Name: shipping_rules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.shipping_rules (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text,
    min_order_value numeric DEFAULT 0,
    max_order_value numeric,
    shipping_charge numeric NOT NULL,
    is_active boolean DEFAULT true
);

--
-- Name: shipping_zone_rates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.shipping_zone_rates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    zone_id uuid,
    min_order_value numeric,
    shipping_charge numeric
);

--
-- Name: shipping_zones; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.shipping_zones (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text,
    states text[]
);

--
-- Name: sku_sequence; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sku_sequence
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

--
-- Name: suppliers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.suppliers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    contact_person text,
    email text,
    phone text,
    address text,
    tax_id text,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

--
-- Name: tags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tags (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text
);

--
-- Name: user_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_profiles (
    id uuid NOT NULL,
    phone text,
    full_name text,
    created_at timestamp with time zone DEFAULT now()
);

--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id uuid NOT NULL,
    full_name text,
    role_id uuid,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    email text
);

--
-- Name: variant_media; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.variant_media (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    variant_id uuid,
    media_url text NOT NULL,
    "position" integer DEFAULT 1,
    created_at timestamp with time zone DEFAULT now()
);

--
-- Name: variant_option_values; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.variant_option_values (
    variant_id uuid NOT NULL,
    option_value_id uuid NOT NULL
);

--
-- Name: webhook_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.webhook_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    provider text NOT NULL,
    delivery_id text NOT NULL,
    event_type text NOT NULL,
    status text NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    last_error text,
    first_seen_at timestamp with time zone DEFAULT now() NOT NULL,
    processed_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT webhook_events_status_check CHECK ((status = ANY (ARRAY['processing'::text, 'processed'::text, 'ignored'::text, 'failed'::text])))
);

--
-- Name: wishlist_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wishlist_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    wishlist_id uuid,
    product_id uuid,
    created_at timestamp with time zone DEFAULT now()
);

--
-- Name: wishlists; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wishlists (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    customer_id uuid,
    created_at timestamp with time zone DEFAULT now()
);

--
-- Name: orders order_number; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders ALTER COLUMN order_number SET DEFAULT nextval('public.orders_order_number_seq'::regclass);

--
-- Name: purchase_orders order_number; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_orders ALTER COLUMN order_number SET DEFAULT nextval('public.purchase_orders_order_number_seq'::regclass);

--
-- Name: app_settings app_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_settings
    ADD CONSTRAINT app_settings_pkey PRIMARY KEY (id);

--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);

--
-- Name: cart_items cart_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cart_items
    ADD CONSTRAINT cart_items_pkey PRIMARY KEY (id);

--
-- Name: categories categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);

--
-- Name: categories categories_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_slug_key UNIQUE (slug);

--
-- Name: checkout_sessions checkout_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.checkout_sessions
    ADD CONSTRAINT checkout_sessions_pkey PRIMARY KEY (id);

--
-- Name: checkout_sessions checkout_sessions_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.checkout_sessions
    ADD CONSTRAINT checkout_sessions_token_key UNIQUE (token);

--
-- Name: coupon_usages coupon_usages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coupon_usages
    ADD CONSTRAINT coupon_usages_pkey PRIMARY KEY (id);

--
-- Name: coupons coupons_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coupons
    ADD CONSTRAINT coupons_code_key UNIQUE (code);

--
-- Name: coupons coupons_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coupons
    ADD CONSTRAINT coupons_pkey PRIMARY KEY (id);

--
-- Name: customer_addresses customer_addresses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customer_addresses
    ADD CONSTRAINT customer_addresses_pkey PRIMARY KEY (id);

--
-- Name: customers customers_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT customers_email_key UNIQUE (email);

--
-- Name: customers customers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT customers_pkey PRIMARY KEY (id);

--
-- Name: expenses expenses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_pkey PRIMARY KEY (id);

--
-- Name: inventory_items inventory_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_items
    ADD CONSTRAINT inventory_items_pkey PRIMARY KEY (id);

--
-- Name: inventory_items inventory_items_variant_id_location_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_items
    ADD CONSTRAINT inventory_items_variant_id_location_id_key UNIQUE (variant_id, location_id);

--
-- Name: inventory_movements inventory_movements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT inventory_movements_pkey PRIMARY KEY (id);

--
-- Name: locations locations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.locations
    ADD CONSTRAINT locations_pkey PRIMARY KEY (id);

--
-- Name: order_addresses order_addresses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_addresses
    ADD CONSTRAINT order_addresses_pkey PRIMARY KEY (id);

--
-- Name: order_items order_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_pkey PRIMARY KEY (id);

--
-- Name: orders orders_payment_request_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_payment_request_token_key UNIQUE (payment_request_token);

--
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);

--
-- Name: payment_request_deliveries payment_request_deliveries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_request_deliveries
    ADD CONSTRAINT payment_request_deliveries_pkey PRIMARY KEY (id);

--
-- Name: payments payments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);

--
-- Name: permissions permissions_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_key_key UNIQUE (key);

--
-- Name: permissions permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_pkey PRIMARY KEY (id);

--
-- Name: preorders preorders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preorders
    ADD CONSTRAINT preorders_pkey PRIMARY KEY (id);

--
-- Name: product_features product_features_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_features
    ADD CONSTRAINT product_features_pkey PRIMARY KEY (id);

--
-- Name: product_media product_media_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_media
    ADD CONSTRAINT product_media_pkey PRIMARY KEY (id);

--
-- Name: product_option_values product_option_values_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_option_values
    ADD CONSTRAINT product_option_values_pkey PRIMARY KEY (id);

--
-- Name: product_options product_options_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_options
    ADD CONSTRAINT product_options_pkey PRIMARY KEY (id);

--
-- Name: product_tags product_tags_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_tags
    ADD CONSTRAINT product_tags_pkey PRIMARY KEY (product_id, tag_id);

--
-- Name: product_variants product_variants_barcode_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_variants
    ADD CONSTRAINT product_variants_barcode_key UNIQUE (barcode);

--
-- Name: product_variants product_variants_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_variants
    ADD CONSTRAINT product_variants_pkey PRIMARY KEY (id);

--
-- Name: product_variants product_variants_sku_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_variants
    ADD CONSTRAINT product_variants_sku_key UNIQUE (sku);

--
-- Name: products products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);

--
-- Name: products products_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_slug_key UNIQUE (slug);

--
-- Name: purchase_order_items purchase_order_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_order_items
    ADD CONSTRAINT purchase_order_items_pkey PRIMARY KEY (id);

--
-- Name: purchase_orders purchase_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_pkey PRIMARY KEY (id);

--
-- Name: refunds refunds_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refunds
    ADD CONSTRAINT refunds_pkey PRIMARY KEY (id);

--
-- Name: reviews reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_pkey PRIMARY KEY (id);

--
-- Name: role_permissions role_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_pkey PRIMARY KEY (role_id, permission_id);

--
-- Name: roles roles_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_name_key UNIQUE (name);

--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);

--
-- Name: shipping_rules shipping_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shipping_rules
    ADD CONSTRAINT shipping_rules_pkey PRIMARY KEY (id);

--
-- Name: shipping_zone_rates shipping_zone_rates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shipping_zone_rates
    ADD CONSTRAINT shipping_zone_rates_pkey PRIMARY KEY (id);

--
-- Name: shipping_zones shipping_zones_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shipping_zones
    ADD CONSTRAINT shipping_zones_pkey PRIMARY KEY (id);

--
-- Name: suppliers suppliers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.suppliers
    ADD CONSTRAINT suppliers_pkey PRIMARY KEY (id);

--
-- Name: tags tags_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tags
    ADD CONSTRAINT tags_name_key UNIQUE (name);

--
-- Name: tags tags_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tags
    ADD CONSTRAINT tags_pkey PRIMARY KEY (id);

--
-- Name: user_profiles user_profiles_phone_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_profiles
    ADD CONSTRAINT user_profiles_phone_key UNIQUE (phone);

--
-- Name: user_profiles user_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_profiles
    ADD CONSTRAINT user_profiles_pkey PRIMARY KEY (id);

--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);

--
-- Name: variant_media variant_media_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.variant_media
    ADD CONSTRAINT variant_media_pkey PRIMARY KEY (id);

--
-- Name: variant_option_values variant_option_values_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.variant_option_values
    ADD CONSTRAINT variant_option_values_pkey PRIMARY KEY (variant_id, option_value_id);

--
-- Name: webhook_events webhook_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.webhook_events
    ADD CONSTRAINT webhook_events_pkey PRIMARY KEY (id);

--
-- Name: webhook_events webhook_events_provider_delivery_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.webhook_events
    ADD CONSTRAINT webhook_events_provider_delivery_id_key UNIQUE (provider, delivery_id);

--
-- Name: wishlist_items wishlist_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wishlist_items
    ADD CONSTRAINT wishlist_items_pkey PRIMARY KEY (id);

--
-- Name: wishlists wishlists_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wishlists
    ADD CONSTRAINT wishlists_pkey PRIMARY KEY (id);

--
-- Name: audit_logs_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX audit_logs_created_idx ON public.audit_logs USING btree (created_at DESC);

--
-- Name: audit_logs_entity_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX audit_logs_entity_idx ON public.audit_logs USING btree (entity_type, entity_id);

--
-- Name: categories_parent_sort_order_name_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX categories_parent_sort_order_name_idx ON public.categories USING btree (parent_id, sort_order, name);

--
-- Name: checkout_sessions_email_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX checkout_sessions_email_idx ON public.checkout_sessions USING btree (lower(email)) WHERE (email IS NOT NULL);

--
-- Name: checkout_sessions_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX checkout_sessions_order_idx ON public.checkout_sessions USING btree (order_id) WHERE (order_id IS NOT NULL);

--
-- Name: checkout_sessions_status_updated_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX checkout_sessions_status_updated_idx ON public.checkout_sessions USING btree (status, updated_at DESC);

--
-- Name: coupons_code_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX coupons_code_idx ON public.coupons USING btree (lower(code));

--
-- Name: idx_expenses_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_expenses_date ON public.expenses USING btree (expense_date);

--
-- Name: idx_inventory_location; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inventory_location ON public.inventory_items USING btree (location_id);

--
-- Name: idx_inventory_variant; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inventory_variant ON public.inventory_items USING btree (variant_id);

--
-- Name: idx_order_items_variant; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_order_items_variant ON public.order_items USING btree (variant_id);

--
-- Name: idx_orders_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_created_at ON public.orders USING btree (created_at DESC);

--
-- Name: idx_orders_customer_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_customer_id ON public.orders USING btree (customer_id);

--
-- Name: idx_orders_guest_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_guest_email ON public.orders USING btree (guest_email);

--
-- Name: idx_orders_guest_phone; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_guest_phone ON public.orders USING btree (guest_phone);

--
-- Name: idx_orders_order_number; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_order_number ON public.orders USING btree (order_number DESC);

--
-- Name: idx_orders_payment_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_payment_status ON public.orders USING btree (payment_status);

--
-- Name: idx_orders_sales_channel; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_sales_channel ON public.orders USING btree (sales_channel);

--
-- Name: idx_orders_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_status ON public.orders USING btree (status);

--
-- Name: idx_orders_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_type ON public.orders USING btree (order_type);

--
-- Name: idx_orders_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_user ON public.orders USING btree (user_id);

--
-- Name: idx_products_slug; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_slug ON public.products USING btree (slug);

--
-- Name: idx_variants_product; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_variants_product ON public.product_variants USING btree (product_id);

--
-- Name: idx_variants_product_default; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_variants_product_default ON public.product_variants USING btree (product_id) WHERE is_default;

--
-- Name: idx_variants_product_option_signature; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_variants_product_option_signature ON public.product_variants USING btree (product_id, option_signature) WHERE (option_signature IS NOT NULL);

--
-- Name: idx_variants_sellable; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_variants_sellable ON public.product_variants USING btree (product_id, sellable_status, is_default, variant_rank);

--
-- Name: idx_webhook_events_provider_seen_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_webhook_events_provider_seen_at ON public.webhook_events USING btree (provider, first_seen_at DESC);

--
-- Name: orders_payment_request_token_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX orders_payment_request_token_idx ON public.orders USING btree (payment_request_token) WHERE (payment_request_token IS NOT NULL);

--
-- Name: payment_request_deliveries_order_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payment_request_deliveries_order_created_idx ON public.payment_request_deliveries USING btree (order_id, created_at DESC);

--
-- Name: payments_provider_provider_reference_uidx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX payments_provider_provider_reference_uidx ON public.payments USING btree (provider, provider_reference) WHERE (provider_reference IS NOT NULL);

--
-- Name: preorders_customer_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX preorders_customer_id_idx ON public.preorders USING btree (customer_id);

--
-- Name: preorders_order_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX preorders_order_id_idx ON public.preorders USING btree (order_id);

--
-- Name: preorders_pending_customer_variant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX preorders_pending_customer_variant_idx ON public.preorders USING btree (customer_id, variant_id) WHERE ((status = 'pending'::text) AND (customer_id IS NOT NULL) AND (variant_id IS NOT NULL));

--
-- Name: preorders_variant_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX preorders_variant_status_idx ON public.preorders USING btree (variant_id, status);

--
-- Name: refunds_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX refunds_order_idx ON public.refunds USING btree (order_id);

--
-- Name: reviews_product_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX reviews_product_idx ON public.reviews USING btree (product_id);

--
-- Name: reviews_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX reviews_status_idx ON public.reviews USING btree (status);

--
-- Name: orders orders_complete_checkout_session; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER orders_complete_checkout_session AFTER UPDATE OF financial_status ON public.orders FOR EACH ROW EXECUTE FUNCTION public.complete_checkout_session_on_order_paid();

--
-- Name: cart_items cart_items_variant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cart_items
    ADD CONSTRAINT cart_items_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id);

--
-- Name: categories categories_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.categories(id);

--
-- Name: checkout_sessions checkout_sessions_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.checkout_sessions
    ADD CONSTRAINT checkout_sessions_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;

--
-- Name: checkout_sessions checkout_sessions_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.checkout_sessions
    ADD CONSTRAINT checkout_sessions_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE SET NULL;

--
-- Name: checkout_sessions checkout_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.checkout_sessions
    ADD CONSTRAINT checkout_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

--
-- Name: coupon_usages coupon_usages_coupon_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coupon_usages
    ADD CONSTRAINT coupon_usages_coupon_id_fkey FOREIGN KEY (coupon_id) REFERENCES public.coupons(id);

--
-- Name: coupon_usages coupon_usages_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coupon_usages
    ADD CONSTRAINT coupon_usages_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id);

--
-- Name: customer_addresses customer_addresses_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customer_addresses
    ADD CONSTRAINT customer_addresses_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id);

--
-- Name: inventory_items inventory_items_location_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_items
    ADD CONSTRAINT inventory_items_location_id_fkey FOREIGN KEY (location_id) REFERENCES public.locations(id);

--
-- Name: inventory_items inventory_items_variant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_items
    ADD CONSTRAINT inventory_items_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE CASCADE;

--
-- Name: inventory_movements inventory_movements_location_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT inventory_movements_location_id_fkey FOREIGN KEY (location_id) REFERENCES public.locations(id);

--
-- Name: inventory_movements inventory_movements_variant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT inventory_movements_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id);

--
-- Name: order_addresses order_addresses_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_addresses
    ADD CONSTRAINT order_addresses_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id);

--
-- Name: order_items order_items_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;

--
-- Name: order_items order_items_variant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id);

--
-- Name: orders orders_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id);

--
-- Name: payment_request_deliveries payment_request_deliveries_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_request_deliveries
    ADD CONSTRAINT payment_request_deliveries_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;

--
-- Name: payments payments_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id);

--
-- Name: preorders preorders_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preorders
    ADD CONSTRAINT preorders_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id);

--
-- Name: preorders preorders_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preorders
    ADD CONSTRAINT preorders_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id);

--
-- Name: preorders preorders_variant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preorders
    ADD CONSTRAINT preorders_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id);

--
-- Name: product_features product_features_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_features
    ADD CONSTRAINT product_features_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id);

--
-- Name: product_media product_media_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_media
    ADD CONSTRAINT product_media_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

--
-- Name: product_option_values product_option_values_option_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_option_values
    ADD CONSTRAINT product_option_values_option_id_fkey FOREIGN KEY (option_id) REFERENCES public.product_options(id) ON DELETE CASCADE;

--
-- Name: product_options product_options_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_options
    ADD CONSTRAINT product_options_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

--
-- Name: product_tags product_tags_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_tags
    ADD CONSTRAINT product_tags_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id);

--
-- Name: product_tags product_tags_tag_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_tags
    ADD CONSTRAINT product_tags_tag_id_fkey FOREIGN KEY (tag_id) REFERENCES public.tags(id);

--
-- Name: product_variants product_variants_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_variants
    ADD CONSTRAINT product_variants_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

--
-- Name: products products_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id);

--
-- Name: purchase_order_items purchase_order_items_purchase_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_order_items
    ADD CONSTRAINT purchase_order_items_purchase_order_id_fkey FOREIGN KEY (purchase_order_id) REFERENCES public.purchase_orders(id) ON DELETE CASCADE;

--
-- Name: purchase_order_items purchase_order_items_variant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_order_items
    ADD CONSTRAINT purchase_order_items_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id);

--
-- Name: purchase_orders purchase_orders_supplier_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES public.suppliers(id);

--
-- Name: refunds refunds_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refunds
    ADD CONSTRAINT refunds_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;

--
-- Name: reviews reviews_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

--
-- Name: role_permissions role_permissions_permission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES public.permissions(id) ON DELETE CASCADE;

--
-- Name: role_permissions role_permissions_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.roles(id) ON DELETE CASCADE;

--
-- Name: shipping_zone_rates shipping_zone_rates_zone_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shipping_zone_rates
    ADD CONSTRAINT shipping_zone_rates_zone_id_fkey FOREIGN KEY (zone_id) REFERENCES public.shipping_zones(id);

--
-- Name: user_profiles user_profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_profiles
    ADD CONSTRAINT user_profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id);

--
-- Name: users users_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

--
-- Name: users users_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.roles(id);

--
-- Name: variant_media variant_media_variant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.variant_media
    ADD CONSTRAINT variant_media_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE CASCADE;

--
-- Name: variant_option_values variant_option_values_option_value_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.variant_option_values
    ADD CONSTRAINT variant_option_values_option_value_id_fkey FOREIGN KEY (option_value_id) REFERENCES public.product_option_values(id) ON DELETE CASCADE;

--
-- Name: variant_option_values variant_option_values_variant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.variant_option_values
    ADD CONSTRAINT variant_option_values_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE CASCADE;

--
-- Name: wishlist_items wishlist_items_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wishlist_items
    ADD CONSTRAINT wishlist_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id);

--
-- Name: wishlist_items wishlist_items_wishlist_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wishlist_items
    ADD CONSTRAINT wishlist_items_wishlist_id_fkey FOREIGN KEY (wishlist_id) REFERENCES public.wishlists(id);

--
-- Name: wishlists wishlists_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wishlists
    ADD CONSTRAINT wishlists_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id);

--
--


-- =====================================================================
-- 2. AUTH HOOK
-- =====================================================================
-- Every new auth user gets a public.users row with the 'user' role.
-- Staff are promoted by an admin (or with section 6 below).

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- =====================================================================
-- 3. SECURITY: ROW LEVEL SECURITY
-- =====================================================================
-- Server code uses the service-role key, which bypasses RLS.
-- These policies govern the public anon key (storefront browser) and
-- signed-in sessions (shoppers on the storefront, staff in the admin).
--   * Staff    = a row in public.users whose role is not 'user'.
--   * Shoppers = any other signed-in user; they only see their own rows.

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.users u
    join public.roles r on r.id = u.role_id
    where u.id = auth.uid()
      and coalesce(u.is_active, true)
      and r.name <> 'user'
  );
$$;

create or replace function public.current_customer_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select c.id
  from public.customers c
  where lower(c.email) = lower(auth.jwt() ->> 'email')
  order by c.created_at
  limit 1;
$$;

grant execute on function public.is_staff() to anon, authenticated;
grant execute on function public.current_customer_id() to anon, authenticated;

-- Turn RLS on for every table in public and clear any old policies.
do $$
declare
  t record;
  p record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
  for p in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

-- Staff can do everything on every table.
do $$
declare
  t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format(
      'create policy staff_all on public.%I for all to authenticated using (public.is_staff()) with check (public.is_staff())',
      t.tablename
    );
  end loop;
end $$;

-- Public catalogue: anyone can read.
do $$
declare
  t text;
begin
  foreach t in array array[
    'categories', 'products', 'product_variants', 'product_options', 'product_option_values',
    'variant_option_values', 'product_media', 'variant_media', 'product_features',
    'product_tags', 'tags', 'inventory_items', 'locations',
    'shipping_rules', 'shipping_zones', 'shipping_zone_rates'
  ] loop
    execute format('create policy public_read on public.%I for select to anon, authenticated using (true)', t);
  end loop;
end $$;

-- Coupons: active coupons are visible to the storefront coupon picker.
create policy public_read_active on public.coupons
  for select to anon, authenticated using (is_active is true);

-- Reviews: approved reviews are public.
create policy public_read_approved on public.reviews
  for select to anon, authenticated using (status = 'approved');

-- Staff roles lookup (admin login checks).
create policy authenticated_read on public.roles
  for select to authenticated using (true);
create policy authenticated_read on public.permissions
  for select to authenticated using (true);
create policy authenticated_read on public.role_permissions
  for select to authenticated using (true);

-- Users: everyone can read and edit their own row (role changes are staff-only).
create policy own_read on public.users
  for select to authenticated using (id = auth.uid());

-- Shopper-owned data.
create policy own_rows on public.customers
  for all to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email'))
  with check (lower(email) = lower(auth.jwt() ->> 'email'));

create policy own_rows on public.user_profiles
  for all to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy own_rows on public.customer_addresses
  for all to authenticated
  using (customer_id = public.current_customer_id())
  with check (customer_id = public.current_customer_id());

create policy own_rows on public.cart_items
  for all to authenticated
  using (customer_id = public.current_customer_id())
  with check (customer_id = public.current_customer_id());

create policy own_rows on public.wishlists
  for all to authenticated
  using (customer_id = public.current_customer_id())
  with check (customer_id = public.current_customer_id());

create policy own_rows on public.wishlist_items
  for all to authenticated
  using (exists (select 1 from public.wishlists w where w.id = wishlist_id and w.customer_id = public.current_customer_id()))
  with check (exists (select 1 from public.wishlists w where w.id = wishlist_id and w.customer_id = public.current_customer_id()));

-- Everything else (orders, payments, checkout sessions, audit logs, refunds,
-- settings, finance, suppliers, webhooks...) is staff / service-role only.


-- =====================================================================
-- 4. GRANTS
-- =====================================================================
-- Supabase grants table access to anon/authenticated by default; RLS above
-- decides what each role can actually see. Make sure the API roles can use
-- the sequences and RPC functions.
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;

-- =====================================================================
-- 5. SEED DATA
-- =====================================================================

insert into public.roles (name) values ('admin'), ('manager'), ('cashier'), ('user')
on conflict (name) do nothing;

insert into public.permissions (key, description) values
  ('view_dashboard',   'Access to the main dashboard'),
  ('manage_users',     'Create, update, and delete staff users'),
  ('manage_roles',     'Create and update roles and permissions'),
  ('manage_products',  'Create, update, delete products and categories'),
  ('manage_inventory', 'View and adjust inventory levels'),
  ('manage_orders',    'View and manage sales orders'),
  ('manage_customers', 'View and manage customer data'),
  ('manage_suppliers', 'View and manage suppliers and purchase orders'),
  ('manage_finance',   'View financial reports and expenses'),
  ('manage_settings',  'Configure system settings'),
  ('manage_reviews',   'Moderate product reviews'),
  ('access_pos',       'Access the Point of Sale system')
on conflict (key) do nothing;

-- admin: everything
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r cross join public.permissions p
where r.name = 'admin'
on conflict do nothing;

-- manager: everything except settings and roles
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r cross join public.permissions p
where r.name = 'manager' and p.key not in ('manage_settings', 'manage_roles')
on conflict do nothing;

-- cashier: POS, orders, customers, dashboard
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r cross join public.permissions p
where r.name = 'cashier' and p.key in ('access_pos', 'manage_orders', 'manage_customers', 'view_dashboard')
on conflict do nothing;

-- 'user' = storefront shoppers: no admin permissions.

-- Default stock location
insert into public.locations (name, is_active)
select 'Main Warehouse', true
where not exists (select 1 from public.locations);

-- Store settings (single row)
insert into public.app_settings (store_name, store_email, store_currency, announcement_background, announcement_text_color)
select 'gadget.ivo', 'support@gadgetivo.com', 'INR', '#000000', '#FFFFFF'
where not exists (select 1 from public.app_settings);

update public.app_settings set
  homepage_slides = jsonb_build_array(
    jsonb_build_object(
      'id', 'hero-1', 'badgeText', 'COMPLETE GADGET SHOP',
      'title', 'Tech You Can Trust', 'highlightText', 'Genuine. Warranty Backed.',
      'description', 'Smartphones, earbuds, smartwatches, chargers and accessories, sealed, genuine and shipped fast across India.',
      'ctaLabel', 'Shop Gadgets', 'ctaHref', '/products',
      'secondaryCtaLabel', 'Categories', 'secondaryCtaHref', '/category',
      'imageUrl', '/images/placeholders/hero-editorial.svg',
      'mobileImageUrl', '/images/placeholders/hero-editorial.svg'
    ),
    jsonb_build_object(
      'id', 'hero-2', 'badgeText', 'NEW ARRIVALS',
      'title', 'Sound That Moves', 'highlightText', 'All-Day Battery.',
      'description', 'True-wireless earbuds and Bluetooth speakers with deep bass, clear calls and fast charging.',
      'ctaLabel', 'Explore Audio', 'ctaHref', '/category/audio',
      'secondaryCtaLabel', 'Categories', 'secondaryCtaHref', '/category',
      'imageUrl', '/images/placeholders/new-arrivals-banner.svg',
      'mobileImageUrl', '/images/placeholders/new-arrivals-banner.svg'
    )
  )
where homepage_slides is null or homepage_slides = '[]'::jsonb;

-- Starter categories (edit or delete in the admin)
insert into public.categories (name, slug, sort_order, image_url, banner_kicker, banner_title, banner_description) values
  ('Smartphones',      'smartphones', 10, '/images/placeholders/cat-smartphones.svg', 'gadget.ivo', 'Smartphones',      'Latest smartphones and refurbished flagships, checked, sealed and backed by warranty.'),
  ('Audio',            'audio',       20, '/images/placeholders/cat-audio.svg',       'gadget.ivo', 'Audio',            'True-wireless earbuds, neckbands and Bluetooth speakers with deep bass and all-day battery.'),
  ('Wearables',        'wearables',   30, '/images/placeholders/cat-wearables.svg',   'gadget.ivo', 'Wearables',        'Smartwatches and fitness bands that track your health, workouts and notifications.'),
  ('Chargers & Power', 'power',       40, '/images/placeholders/cat-power.svg',       'gadget.ivo', 'Chargers & Power', 'Fast chargers, power banks and cables that keep every device topped up.'),
  ('Accessories',      'accessories', 50, '/images/placeholders/cat-accessories.svg', 'gadget.ivo', 'Accessories',      'Cases, screen guards, stands and everyday add-ons for your phone and laptop.')
on conflict (slug) do nothing;


-- =====================================================================
-- 5b. PERFORMANCE (indexes + RLS initPlan)
-- =====================================================================
-- gadget.ivo performance pass (safe to re-run).
-- 1. Index every foreign key that had none (joins, cascades, RLS lookups).
-- 2. Indexes for the storefront's hot filters and the admin/storefront ILIKE searches.
-- 3. Drop indexes that duplicate a unique constraint.
-- 4. Rewrite RLS policies so is_staff()/current_customer_id()/auth.*() run once
--    per query instead of once per row (Supabase "auth_rls_initplan" advice).

-- 1. Foreign-key indexes ------------------------------------------------------
create index if not exists idx_cart_items_variant_id on public.cart_items (variant_id);
create index if not exists idx_checkout_sessions_customer_id on public.checkout_sessions (customer_id);
create index if not exists idx_checkout_sessions_user_id on public.checkout_sessions (user_id);
create index if not exists idx_coupon_usages_coupon_id on public.coupon_usages (coupon_id);
create index if not exists idx_coupon_usages_order_id on public.coupon_usages (order_id);
create index if not exists idx_customer_addresses_customer_id on public.customer_addresses (customer_id);
create index if not exists idx_inventory_movements_location_id on public.inventory_movements (location_id);
create index if not exists idx_inventory_movements_variant_id on public.inventory_movements (variant_id);
create index if not exists idx_order_addresses_order_id on public.order_addresses (order_id);
create index if not exists idx_order_items_order_id on public.order_items (order_id);
create index if not exists idx_payments_order_id on public.payments (order_id);
create index if not exists idx_product_features_product_id on public.product_features (product_id);
create index if not exists idx_product_media_product_id on public.product_media (product_id);
create index if not exists idx_product_option_values_option_id on public.product_option_values (option_id);
create index if not exists idx_product_options_product_id on public.product_options (product_id);
create index if not exists idx_product_tags_tag_id on public.product_tags (tag_id);
create index if not exists idx_purchase_order_items_po_id on public.purchase_order_items (purchase_order_id);
create index if not exists idx_purchase_order_items_variant_id on public.purchase_order_items (variant_id);
create index if not exists idx_purchase_orders_supplier_id on public.purchase_orders (supplier_id);
create index if not exists idx_role_permissions_permission_id on public.role_permissions (permission_id);
create index if not exists idx_shipping_zone_rates_zone_id on public.shipping_zone_rates (zone_id);
create index if not exists idx_users_role_id on public.users (role_id);
create index if not exists idx_variant_media_variant_id on public.variant_media (variant_id);
create index if not exists idx_variant_option_values_option_value_id on public.variant_option_values (option_value_id);
create index if not exists idx_wishlist_items_product_id on public.wishlist_items (product_id);
create index if not exists idx_wishlist_items_wishlist_id on public.wishlist_items (wishlist_id);
create index if not exists idx_wishlists_customer_id on public.wishlists (customer_id);

-- 2. Hot filters and searches -------------------------------------------------
-- Storefront: active products by category, newest first.
create index if not exists idx_products_status_category on public.products (status, category_id);
create index if not exists idx_products_created_at on public.products (created_at desc);
-- current_customer_id() and order lookups match customers by email, case-insensitively.
create index if not exists idx_customers_email_lower on public.customers (lower(email));

-- Trigram indexes make '%term%' ILIKE searches use an index instead of a full scan.
create extension if not exists pg_trgm;
do $$
declare
  trgm_ops text := (
    select format('%I.gin_trgm_ops', n.nspname)
    from pg_opclass o join pg_namespace n on n.oid = o.opcnamespace
    where o.opcname = 'gin_trgm_ops' limit 1
  );
begin
  execute format('create index if not exists idx_products_title_trgm on public.products using gin (title %s)', trgm_ops);
  execute format('create index if not exists idx_variants_sku_trgm on public.product_variants using gin (sku %s)', trgm_ops);
  execute format('create index if not exists idx_customers_email_trgm on public.customers using gin (email %s)', trgm_ops);
end $$;

-- 3. Duplicate indexes ---------------------------------------------------------
-- Same column as the unique constraints products_slug_key / orders_payment_request_token_key.
drop index if exists public.idx_products_slug;
drop index if exists public.orders_payment_request_token_idx;

-- 4. RLS: evaluate helper functions once per statement -------------------------
do $$
declare
  p record;
  pattern constant text := '(?<!SELECT )((public\.)?(is_staff|current_customer_id)|auth\.(uid|jwt|role))\(\)';
  new_qual text;
  new_check text;
  sql text;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (qual ~ pattern or with_check ~ pattern)
  loop
    new_qual := regexp_replace(p.qual, pattern, '(select \1())', 'g');
    new_check := regexp_replace(p.with_check, pattern, '(select \1())', 'g');
    sql := format('alter policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
    if new_qual is not null then
      sql := sql || format(' using (%s)', new_qual);
    end if;
    if new_check is not null then
      sql := sql || format(' with check (%s)', new_check);
    end if;
    execute sql;
  end loop;
end $$;



-- =====================================================================
-- 5c. CASH ON DELIVERY (advance + balance)
-- =====================================================================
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


-- =====================================================================
-- 6. MAKE YOURSELF ADMIN
-- =====================================================================
-- 1) Sign up / log in once on the admin site with your email.
-- 2) Replace the email below, uncomment, and run just this statement:
--
-- update public.users
-- set role_id = (select id from public.roles where name = 'admin')
-- where email = 'you@example.com';
