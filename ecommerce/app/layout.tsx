import type { Metadata } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import Script from "next/script";
import "./globals.css";
import { Navbar } from "@/components/ui/Navbar";
import { Footer } from "@/components/ui/Footer";
import { WhatsAppButton } from "@/components/ui/WhatsAppButton";
import { AuthSessionSync } from "@/components/providers/AuthSessionSync";
import { AnalyticsConsent } from "@/components/providers/AnalyticsConsent";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { AuthModal } from "@/components/modals/AuthModal";
import { NavigationPreloader } from "@/components/ui/NavigationPreloader";
import { getCachedHomeBannerSettings } from "@/lib/server/catalog";
import { DEFAULT_SITE_URL, getSiteUrl } from "@/lib/server/site-url";
import { BRAND } from "@/lib/brand";

// Self-host the font binary so builds never depend on the Google Fonts CDN.
const openSans = localFont({
  src: "./fonts/open-sans-latin-variable.woff2",
  variable: "--font-open-sans",
  weight: "300 800",
  style: "normal",
  display: "swap",
  adjustFontFallback: "Arial",
});

const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID;
const FB_PIXEL_ID = process.env.NEXT_PUBLIC_FB_PIXEL_ID;

const SITE_URL = getSiteUrl() || DEFAULT_SITE_URL;

export const revalidate = 300;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${BRAND.name} | ${BRAND.tagline}`,
    template: `%s | ${BRAND.name}`,
  },
  description: BRAND.description,
  keywords: [
    'gadget shop',
    'buy gadgets online India',
    'smartphones',
    'wireless earbuds',
    'smartwatch',
    'chargers and power banks',
    'mobile accessories',
    BRAND.name,
  ],
  authors: [{ name: BRAND.name, url: SITE_URL }],
  creator: BRAND.name,
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: SITE_URL,
    siteName: BRAND.name,
    title: `${BRAND.name} | ${BRAND.tagline}`,
    description: BRAND.description,
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: `${BRAND.name} | ${BRAND.tagline}`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${BRAND.name} | ${BRAND.tagline}`,
    description: BRAND.description,
    images: ['/og-image.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
  },
  icons: {
    icon: [
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
      { url: '/favicon.ico', sizes: 'any' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
  },
  manifest: '/manifest.json',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const bannerSettings = await getCachedHomeBannerSettings();

  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${openSans.variable} h-full antialiased scroll-pt-32`}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        {CLARITY_ID ? (
          <Script id="clarity-script" strategy="afterInteractive">
            {`
              (function(c,l,a,r,i,t,y){
                  c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
                  t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
                  y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
              })(window, document, "clarity", "script", ${JSON.stringify(CLARITY_ID)});
            `}
          </Script>
        ) : null}
        {FB_PIXEL_ID ? (
          <Script id="fb-pixel" strategy="afterInteractive">
            {`
              !function(f,b,e,v,n,t,s)
              {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
              n.callMethod.apply(n,arguments):n.queue.push(arguments)};
              if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
              n.queue=[];t=b.createElement(e);t.async=!0;
              t.src=v;s=b.getElementsByTagName(e)[0];
              s.parentNode.insertBefore(t,s)}(window, document,'script',
              'https://connect.facebook.net/en_US/fbevents.js');
              fbq('init', ${JSON.stringify(FB_PIXEL_ID)});
              fbq('track', 'PageView');
            `}
          </Script>
        ) : null}
      </head>
      <body className="min-h-full flex flex-col font-sans bg-surface text-ink">
        {FB_PIXEL_ID ? (
          <noscript>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              height="1"
              width="1"
              style={{ display: "none" }}
              src={`https://www.facebook.com/tr?id=${FB_PIXEL_ID}&ev=PageView&noscript=1`}
              alt=""
            />
          </noscript>
        ) : null}
        <ThemeProvider>
          <Suspense fallback={null}>
            <NavigationPreloader />
          </Suspense>
          <AuthSessionSync />
          <Suspense fallback={null}>
            <AnalyticsConsent />
          </Suspense>
          <Navbar announcement={bannerSettings.announcement} />
          <div className="flex-1">{children}</div>
          <Footer />
          <WhatsAppButton />
          <Suspense fallback={null}>
            <AuthModal />
          </Suspense>
        </ThemeProvider>
      </body>
    </html>
  );
}
