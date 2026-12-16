-- Add admin-editable Shop by Category showcase configuration to app_settings.
-- Safe to run multiple times.
alter table public.app_settings
  add column if not exists category_showcase jsonb default jsonb_build_object(
    'sectionTitle', 'Shop by Category',
    'mode', 'categories_with_promo',
    'promoCard', jsonb_build_object(
      'name', 'Under ₹1,799',
      'href', '/products?maxPrice=1799',
      'description', 'Curated layering essentials, charm pendants, and signature everyday gifts under ₹1,799.',
      'image', 'https://res.cloudinary.com/zivp4yyq/image/upload/f_auto/q_auto/IMG_20261118_113334.jpg.jpg'
    ),
    'customCards', jsonb_build_array(
      jsonb_build_object(
        'name', 'Necklaces',
        'href', '/category/necklaces',
        'description', 'Delicate clover pendants, timeless chains, and layered statement necklaces in 18K PVD gold.',
        'image', 'https://res.cloudinary.com/zivp4yyq/image/upload/f_auto/q_auto/IMG_20261118_113317.jpg.jpg'
      ),
      jsonb_build_object(
        'name', 'Bracelets',
        'href', '/category/bracelets',
        'description', 'Waterproof charm chains, sculpted cuffs, and timeless wrist stacks made to never tarnish.',
        'image', 'https://res.cloudinary.com/zivp4yyq/image/upload/f_auto/q_auto/IMG_20261118_113451.jpg.jpg'
      ),
      jsonb_build_object(
        'name', 'Earrings',
        'href', '/category/earrings',
        'description', 'Sculpted hoops, huggies, and sparkling studs crafted for waterproof everyday comfort.',
        'image', 'https://res.cloudinary.com/zivp4yyq/image/upload/f_auto/q_auto/IMG_20261118_113218.jpg.jpg'
      ),
      jsonb_build_object(
        'name', 'Under ₹1,799',
        'href', '/products?maxPrice=1799',
        'description', 'Curated layering essentials, charm pendants, and signature everyday gifts under ₹1,799.',
        'image', 'https://res.cloudinary.com/zivp4yyq/image/upload/f_auto/q_auto/IMG_20261118_113334.jpg.jpg'
      )
    )
  );

update public.app_settings
set
  category_showcase = coalesce(
    category_showcase,
    jsonb_build_object(
      'sectionTitle', 'Shop by Category',
      'mode', 'categories_with_promo',
      'promoCard', jsonb_build_object(
        'name', 'Under ₹1,799',
        'href', '/products?maxPrice=1799',
        'description', 'Curated layering essentials, charm pendants, and signature everyday gifts under ₹1,799.',
        'image', 'https://res.cloudinary.com/zivp4yyq/image/upload/f_auto/q_auto/IMG_20261118_113334.jpg.jpg'
      ),
      'customCards', jsonb_build_array(
        jsonb_build_object(
          'name', 'Necklaces',
          'href', '/category/necklaces',
          'description', 'Delicate clover pendants, timeless chains, and layered statement necklaces in 18K PVD gold.',
          'image', 'https://res.cloudinary.com/zivp4yyq/image/upload/f_auto/q_auto/IMG_20261118_113317.jpg.jpg'
        ),
        jsonb_build_object(
          'name', 'Bracelets',
          'href', '/category/bracelets',
          'description', 'Waterproof charm chains, sculpted cuffs, and timeless wrist stacks made to never tarnish.',
          'image', 'https://res.cloudinary.com/zivp4yyq/image/upload/f_auto/q_auto/IMG_20261118_113451.jpg.jpg'
        ),
        jsonb_build_object(
          'name', 'Earrings',
          'href', '/category/earrings',
          'description', 'Sculpted hoops, huggies, and sparkling studs crafted for waterproof everyday comfort.',
          'image', 'https://res.cloudinary.com/zivp4yyq/image/upload/f_auto/q_auto/IMG_20261118_113218.jpg.jpg'
        ),
        jsonb_build_object(
          'name', 'Under ₹1,799',
          'href', '/products?maxPrice=1799',
          'description', 'Curated layering essentials, charm pendants, and signature everyday gifts under ₹1,799.',
          'image', 'https://res.cloudinary.com/zivp4yyq/image/upload/f_auto/q_auto/IMG_20261118_113334.jpg.jpg'
        )
      )
    )
  ),
  updated_at = now()
where true;
