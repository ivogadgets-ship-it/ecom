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

analyze;
