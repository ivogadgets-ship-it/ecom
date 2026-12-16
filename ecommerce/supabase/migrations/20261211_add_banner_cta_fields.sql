-- Add editable primary & secondary CTA button columns for the Brand Promise banner
-- and ensure homepage_slides JSONB elements carry secondary CTA keys in order.
alter table public.app_settings
  add column if not exists promise_cta_label text default 'Shop New Arrivals',
  add column if not exists promise_cta_href text default '/products?sort=new',
  add column if not exists promise_secondary_cta_label text default 'Our Story',
  add column if not exists promise_secondary_cta_href text default '/about';

update public.app_settings
set
  promise_cta_label = coalesce(nullif(trim(promise_cta_label), ''), 'Shop New Arrivals'),
  promise_cta_href = coalesce(nullif(trim(promise_cta_href), ''), '/products?sort=new'),
  promise_secondary_cta_label = coalesce(nullif(trim(promise_secondary_cta_label), ''), 'Our Story'),
  promise_secondary_cta_href = coalesce(nullif(trim(promise_secondary_cta_href), ''), '/about'),
  homepage_slides = case
    when jsonb_typeof(homepage_slides) = 'array' then (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'secondaryCtaLabel', 'Collections',
            'secondaryCtaHref', '/category'
          ) || t.elem
          order by t.ord
        ),
        '[]'::jsonb
      )
      from jsonb_array_elements(homepage_slides) with ordinality as t(elem, ord)
    )
    else '[]'::jsonb
  end,
  updated_at = now()
where true;
