-- Rebrand: Lily Luxora (jewellery) -> gadget.ivo (Complete gadget shop).
-- Updates stored storefront/admin copy and column defaults. Safe to run multiple times.
-- NOTE: this replaces homepage slides, promise block and category showcase with gadget defaults.

-- 1. Column defaults
alter table public.app_settings alter column store_name set default 'gadget.ivo';
alter table public.app_settings alter column hero_badge_text set default 'gadget.ivo';
alter table public.app_settings alter column hero_title set default 'Tech You Can Trust';
alter table public.app_settings alter column hero_highlight_text set default 'Genuine. Warranty Backed.';
alter table public.app_settings alter column hero_description set default 'Smartphones, earbuds, smartwatches, chargers and accessories, sealed, genuine and shipped fast across India.';
alter table public.app_settings alter column hero_image_url set default '/images/placeholders/hero-editorial.svg';
alter table public.app_settings alter column promise_kicker_text set default 'The gadget.ivo Promise';
alter table public.app_settings alter column promise_title set default 'Genuine Gadgets. Real Support.';
alter table public.app_settings alter column promise_description set default 'Every product at gadget.ivo is sourced from authorised distributors, quality-checked before dispatch and backed by warranty. Have a question? Our team is one WhatsApp message away.';
alter table public.app_settings alter column promise_image_url set default '/images/placeholders/brand-story.svg';
alter table public.app_settings alter column announcement_background set default '#000000';
alter table public.app_settings alter column announcement_text_color set default '#FFFFFF';

-- 2. Store identity, homepage copy and announcement colours
update public.app_settings
set
  store_name = 'gadget.ivo',
  store_email = case
    when store_email is null or store_email ilike '%lilyluxora%' then 'support@gadgetivo.com'
    else store_email
  end,
  hero_badge_text = 'gadget.ivo',
  hero_title = 'Tech You Can Trust',
  hero_highlight_text = 'Genuine. Warranty Backed.',
  hero_description = 'Smartphones, earbuds, smartwatches, chargers and accessories, sealed, genuine and shipped fast across India.',
  hero_image_url = '/images/placeholders/hero-editorial.svg',
  promise_kicker_text = 'The gadget.ivo Promise',
  promise_title = 'Genuine Gadgets. Real Support.',
  promise_description = 'Every product at gadget.ivo is sourced from authorised distributors, quality-checked before dispatch and backed by warranty. Have a question? Our team is one WhatsApp message away.',
  promise_image_url = '/images/placeholders/brand-story.svg',
  announcement_background = '#000000',
  announcement_text_color = '#FFFFFF',
  announcement_text = case when announcement_text ~* 'lily|luxora|jewel|tarnish|pvd' then '' else announcement_text end,
  homepage_slides = jsonb_build_array(
    jsonb_build_object(
      'id', 'hero-1',
      'badgeText', 'COMPLETE GADGET SHOP',
      'title', 'Tech You Can Trust',
      'highlightText', 'Genuine. Warranty Backed.',
      'description', 'Smartphones, earbuds, smartwatches, chargers and accessories, sealed, genuine and shipped fast across India.',
      'ctaLabel', 'Shop Gadgets',
      'ctaHref', '/products',
      'secondaryCtaLabel', 'Categories',
      'secondaryCtaHref', '/category',
      'imageUrl', '/images/placeholders/hero-editorial.svg',
      'mobileImageUrl', '/images/placeholders/hero-editorial.svg'
    ),
    jsonb_build_object(
      'id', 'hero-2',
      'badgeText', 'NEW ARRIVALS',
      'title', 'Sound That Moves',
      'highlightText', 'All-Day Battery.',
      'description', 'True-wireless earbuds and Bluetooth speakers with deep bass, clear calls and fast charging.',
      'ctaLabel', 'Explore Audio',
      'ctaHref', '/category/audio',
      'secondaryCtaLabel', 'Categories',
      'secondaryCtaHref', '/category',
      'imageUrl', '/images/placeholders/new-arrivals-banner.svg',
      'mobileImageUrl', '/images/placeholders/new-arrivals-banner.svg'
    )
  ),
  category_showcase = jsonb_build_object(
    'sectionTitle', 'Shop by Category',
    'mode', 'categories_only',
    'promoCard', jsonb_build_object(
      'name', 'Under ₹999',
      'href', '/products?maxPrice=999',
      'description', 'Chargers, cables, cases and everyday add-ons under ₹999.',
      'image', '/images/placeholders/cat-accessories.svg'
    ),
    'customCards', jsonb_build_array(
      jsonb_build_object('name', 'Audio', 'href', '/category/audio', 'description', 'True-wireless earbuds, neckbands and Bluetooth speakers.', 'image', '/images/placeholders/cat-audio.svg'),
      jsonb_build_object('name', 'Wearables', 'href', '/category/wearables', 'description', 'Smartwatches and fitness bands with health tracking.', 'image', '/images/placeholders/cat-wearables.svg'),
      jsonb_build_object('name', 'Chargers & Power', 'href', '/category/power', 'description', 'Fast chargers, power banks and cables.', 'image', '/images/placeholders/cat-power.svg'),
      jsonb_build_object('name', 'Accessories', 'href', '/category/accessories', 'description', 'Cases, screen guards, stands and more.', 'image', '/images/placeholders/cat-accessories.svg')
    )
  ),
  invoice_template = coalesce(invoice_template, '{}'::jsonb) || jsonb_build_object(
    'heroMessage', 'Welcome to gadget.ivo. Discover the latest gadgets and enjoy every purchase.',
    'footerNote', 'Thank you for shopping with gadget.ivo.',
    'surfaceColor', '#f5f5f5'
  );
