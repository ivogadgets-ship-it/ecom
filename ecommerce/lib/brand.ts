// Single source of truth for gadget.ivo branding in the storefront.
// Replace the placeholder contact details here.
export const BRAND = {
  name: 'gadget.ivo',
  tagline: 'Complete gadget shop',
  description:
    'Shop genuine smartphones, audio, wearables, chargers and accessories at gadget.ivo. Warranty-backed gadgets shipped fast across India.',
  email: 'Ivo.gadgets@gmail.com',
  instagram: '@gadget.ivo',
  instagramUrl: 'https://www.instagram.com/gadget.ivo',
  domain: 'gadgetivo.com',
  siteUrl: 'https://www.gadgetivo.com',
  whatsapp: '918113874969',
  whatsappDisplay: '+91 81138 74969',
} as const;

export const whatsappLink = (message?: string) =>
  `https://wa.me/${BRAND.whatsapp}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
