# gadget.ivo storefront

Customer-facing store for **gadget.ivo — Complete gadget shop** (Next.js 16, Tailwind v4, Supabase, Razorpay).

## Develop

```bash
npm install
npm run dev
```

## Branding

- Contact details, domain and tagline live in `lib/brand.ts`.
- Theme tokens (dark neon default plus a light theme) live in `app/globals.css`. Use the semantic Tailwind colours (`bg-surface`, `bg-card`, `text-ink`, `text-ink-soft`, `border-line`, `bg-accent`, `neon-text`, `neon-box`) instead of hex values.
- Logo and icons: `public/logo.png`, `app/icon.svg`, `public/*.png`.

## Environment

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase |
| `NEXT_PUBLIC_SITE_URL` | Canonical site URL |
| `NEXT_PUBLIC_FB_PIXEL_ID`, `NEXT_PUBLIC_CLARITY_ID`, `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Optional analytics (scripts load only when set) |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `STORE_OWNER_EMAIL` | Order emails |
| `REVALIDATE_SECRET` | Shared secret for `POST /api/revalidate` (the admin calls it after catalogue/banner changes). Use the same value in the admin. |

## Caching

Catalogue and banner data is cached for 5 minutes (`lib/server/catalog.ts`, tags `catalog` and `settings`). The home, category and product pages are served from that cache (ISR). The cache is refreshed early when:
- the admin saves a product, category, stock, review, banner or settings change (needs `REVALIDATE_SECRET` + `STOREFRONT_URL` in the admin);
- an order is paid (stock changed).

Manual refresh: `curl -X POST -H "x-revalidate-secret: $REVALIDATE_SECRET" https://www.gadgetivo.com/api/revalidate`
