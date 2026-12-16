-- Update shipping defaults to ₹999 free-shipping threshold and flat ₹69 Pan-India delivery
alter table if exists public.app_settings
  alter column free_shipping_threshold set default 999,
  alter column kerala_shipping_charge set default 69,
  alter column other_states_shipping_charge set default 69;

update public.app_settings
set
  free_shipping_threshold = 999,
  kerala_shipping_charge = 69,
  other_states_shipping_charge = 69,
  hero_badge_text = case
    when hero_badge_text is not null then regexp_replace(hero_badge_text, 'water\s*proof', 'WATER-FRIENDLY', 'gi')
    else hero_badge_text
  end,
  hero_description = case
    when hero_description is not null then regexp_replace(hero_description, 'water\s*proof', 'water-friendly', 'gi')
    else hero_description
  end,
  promise_description = case
    when promise_description is not null then regexp_replace(promise_description, '100%\s*water\s*proof', 'water-friendly', 'gi')
    else promise_description
  end,
  announcement_text = case
    when announcement_text is not null then regexp_replace(
      regexp_replace(announcement_text, '100%\s*water\s*proof', 'Water-Friendly', 'gi'),
      'guaranteed',
      '',
      'gi'
    )
    else announcement_text
  end,
  homepage_slides = case
    when homepage_slides is not null then regexp_replace(homepage_slides::text, 'water\s*proof', 'Water-Friendly', 'gi')::jsonb
    else homepage_slides
  end,
  category_showcase = case
    when category_showcase is not null then regexp_replace(category_showcase::text, 'water\s*proof', 'water-friendly', 'gi')::jsonb
    else category_showcase
  end;
