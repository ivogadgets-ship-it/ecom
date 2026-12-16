import { Metadata } from 'next';
import { Instagram, Mail, Clock, MessageSquare, PhoneCall } from 'lucide-react';
import { BRAND, whatsappLink } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'Contact Support | gadget.ivo',
  description: 'Get in touch with gadget.ivo on WhatsApp, Instagram or email. We can help with product advice, orders, warranty and setup.',
  alternates: {
    canonical: '/contact',
  },
  openGraph: {
    title: 'Customer Support | gadget.ivo',
    description: 'Get in touch with gadget.ivo via WhatsApp, Instagram, or email.',
    url: '/contact',
    type: 'website',
  },
};

export default function ContactPage() {
  return (
    <main className="w-full bg-surface text-ink min-h-screen">
      <section className="max-w-4xl mx-auto px-4 md:px-12 pt-16 md:pt-24 pb-12 text-center">
        <span className="text-accent uppercase tracking-[0.24em] text-xs font-sans font-semibold mb-3 block">
          Customer Support
        </span>
        <h1 className="text-3xl sm:text-5xl font-heading font-normal tracking-tight text-ink mb-4">
          We&apos;re Here to Help
        </h1>
        <p className="text-xs sm:text-sm font-sans text-ink-soft max-w-lg mx-auto leading-relaxed">
          Need help choosing the right gadget, tracking an order or claiming warranty? Our team is here to help.
        </p>
        <div className="h-[1px] w-24 bg-line/70 mx-auto mt-8" />
      </section>

      <section className="max-w-6xl mx-auto px-4 md:px-12 pb-20">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <a
            href={whatsappLink()}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex flex-col items-center text-center p-8 bg-card rounded-2xl border border-line/40 shadow-xs hover:border-accent transition-all"
          >
            <div className="w-12 h-12 rounded-full bg-surface-2/75 flex items-center justify-center text-accent mb-5 group-hover:scale-105 transition-transform">
              <MessageSquare className="w-5 h-5 stroke-[1.75]" />
            </div>
            <h3 className="font-heading text-lg font-normal text-ink mb-2">WhatsApp Support</h3>
            <p className="text-ink-soft font-sans text-xs mb-4 leading-relaxed">
              Instant assistance for order tracking, styling questions, and gifting.
            </p>
            <span className="mt-auto inline-flex items-center text-xs font-sans font-semibold text-accent underline underline-offset-4">
              Chat on WhatsApp →
            </span>
          </a>

          <a
            href={BRAND.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex flex-col items-center text-center p-8 bg-card rounded-2xl border border-line/40 shadow-xs hover:border-accent transition-all"
          >
            <div className="w-12 h-12 rounded-full bg-surface-2/75 flex items-center justify-center text-accent mb-5 group-hover:scale-105 transition-transform">
              <Instagram className="w-5 h-5 stroke-[1.75]" />
            </div>
            <h3 className="font-heading text-lg font-normal text-ink mb-2">Instagram Direct</h3>
            <p className="text-ink-soft font-sans text-xs mb-4 leading-relaxed">
              Follow {BRAND.instagram} for new launches, deals and unboxing reels.
            </p>
            <span className="mt-auto inline-flex items-center text-xs font-sans font-semibold text-accent underline underline-offset-4">
              {BRAND.instagram} →
            </span>
          </a>

          <a
            href={`mailto:${BRAND.email}`}
            className="group flex flex-col items-center text-center p-8 bg-card rounded-2xl border border-line/40 shadow-xs hover:border-accent transition-all"
          >
            <div className="w-12 h-12 rounded-full bg-surface-2/75 flex items-center justify-center text-accent mb-5 group-hover:scale-105 transition-transform">
              <Mail className="w-5 h-5 stroke-[1.75]" />
            </div>
            <h3 className="font-heading text-lg font-normal text-ink mb-2">Email Support</h3>
            <p className="text-ink-soft font-sans text-xs mb-4 leading-relaxed">
              For corporate gifting, bulk orders, and formal customer inquiries.
            </p>
            <span className="mt-auto inline-flex items-center text-xs font-sans font-semibold text-accent underline underline-offset-4">
              {BRAND.email} →
            </span>
          </a>
        </div>

        <div className="rounded-2xl border border-line/45 bg-surface-2/75 p-8 md:p-10 shadow-xs grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <span className="text-accent uppercase tracking-[0.2em] text-xs font-sans font-semibold block">
              Support Hours
            </span>
            <h2 className="font-heading text-2xl font-normal text-ink">
              We Are Available Daily
            </h2>
            <div className="space-y-2.5 font-sans text-xs sm:text-sm text-ink-soft">
              <div className="flex items-center gap-3">
                <Clock className="w-4 h-4 text-accent shrink-0" />
                <span>Monday – Sunday: 10:00 AM – 11:00 PM (IST)</span>
              </div>
              <div className="flex items-center gap-3">
                <PhoneCall className="w-4 h-4 text-accent shrink-0" />
                <span>Direct WhatsApp Helpline: {BRAND.whatsappDisplay}</span>
              </div>
            </div>
          </div>

          <div className="space-y-4 md:border-l md:border-line/40 md:pl-8">
            <span className="text-accent uppercase tracking-[0.2em] text-xs font-sans font-semibold block">
              Pan-India Express Dispatch
            </span>
            <h2 className="font-heading text-2xl font-normal text-ink">
              Fast, Insured Deliveries
            </h2>
            <p className="font-sans text-xs sm:text-sm text-ink-soft leading-relaxed">
              All orders are packed in signature gadget.ivo boxes and dispatched within 24–48 hours from Kerala. Standard delivery arrives within 7 days across India.
            </p>
            <p className="font-sans text-xs text-ink-soft pt-1 border-t border-line/35">
              Operated by <strong className="text-ink">gadget.ivo</strong> &bull; {BRAND.email}
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
