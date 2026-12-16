# gadget.ivo admin

Admin / ERP for **gadget.ivo**: products, orders, POS, inventory, coupons, banners and invoices (Next.js 16, Supabase).

## Develop

```bash
npm install
npm run dev
```

Brand fallbacks (name, support email) live in `lib/brand.ts`. The store name, email and invoice text shown to customers come from **Settings** (the `app_settings` table).

Database migrations are in `supabase/migrations/`. Apply `20261216_rebrand_gadget_ivo.sql` to switch the stored storefront copy to gadget.ivo.
Apply `20261217_performance_indexes.sql` for the foreign-key/search indexes and faster RLS policies (already included in `supabase/full_schema.sql` for new projects).

## Environment (in addition to Supabase / Razorpay / Cloudinary / Resend)

| Variable | Purpose |
| --- | --- |
| `STOREFRONT_URL` | Storefront base URL, e.g. `https://www.gadgetivo.com` (falls back to `NEXT_PUBLIC_SITE_URL`) |
| `REVALIDATE_SECRET` | Same value as in the storefront; lets admin saves refresh the storefront cache immediately. Without it the storefront catches up within 5 minutes. |
