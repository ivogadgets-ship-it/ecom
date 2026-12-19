import type { Metadata } from 'next';
import { BRAND } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Terms and conditions governing the use of the gadget.ivo website and all orders.',
  alternates: { canonical: '/terms-of-service' },
};

export default function TermsOfServicePage() {
  return (
    <main className="w-full bg-surface text-ink min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 py-12 md:py-16">
        <div className="border-b border-line/45 pb-6 mb-8">
          <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.22em] text-accent block mb-2">
            gadget.ivo Policies
          </span>
          <h1 className="text-3xl md:text-4xl font-heading tracking-tight text-ink">
            Terms of Service
          </h1>
        </div>

        <div className="space-y-6 font-sans text-sm sm:text-base text-ink-soft leading-relaxed">
          <section className="rounded-2xl bg-card border border-line/40 p-6 sm:p-8 space-y-3 shadow-sm">
            <h2 className="text-xl font-heading text-ink">User Agreement &amp; Merchant Details</h2>
            <p>
              This website is owned and operated by <strong className="text-ink font-semibold">gadget.ivo</strong>. By accessing the gadget.ivo website or placing an order, you agree to be bound by these Terms of Service. We reserve the right to update these terms at our discretion.
            </p>
          </section>

          <section className="rounded-2xl bg-card border border-line/40 p-6 sm:p-8 space-y-3 shadow-sm">
            <h2 className="text-xl font-heading text-ink">Governing Laws</h2>
            <p>
              This website is governed by the laws and courts of India (Karnataka jurisdiction). Any orders placed on this site and use of this site must comply with applicable national and local laws.
            </p>
          </section>

          <section className="rounded-2xl bg-card border border-line/40 p-6 sm:p-8 space-y-3 shadow-sm">
            <h2 className="text-xl font-heading text-ink">Product Information &amp; Pricing</h2>
            <p>
              We take utmost care to ensure product descriptions, specifications, pricing in INR, and availability are accurate. In the event of an inadvertent error or inaccuracy, we reserve the right to correct or update information and cancel or adjust unshipped orders accordingly.
            </p>
          </section>

          <section className="rounded-2xl bg-card border border-line/40 p-6 sm:p-8 space-y-3 shadow-sm">
            <h2 className="text-xl font-heading text-ink">Payment Terms</h2>
            <p>
              Pay the full amount online via Razorpay (UPI, Credit/Debit Cards, Net Banking and Wallets), or choose Cash on Delivery (COD). For COD, a small advance is paid online to confirm the order: &#8377;50 for orders up to &#8377;999, &#8377;100 for &#8377;1,000&#8211;1,499, &#8377;150 for &#8377;1,500&#8211;1,999, and a further &#8377;50 for every additional &#8377;500. The advance is adjusted against your order total, and the balance is paid to the courier on delivery. If a COD parcel is refused or not accepted at delivery, the advance is not refunded, as it covers the two-way shipping cost.
            </p>
          </section>

          <section className="rounded-2xl bg-card border border-line/40 p-6 sm:p-8 space-y-3 shadow-sm">
            <h2 className="text-xl font-heading text-ink">Returns &amp; Refunds</h2>
            <p>
              Returns or replacements are accepted only for verified transit damage, wrong items, or dead-on-arrival / defective units reported within 48 hours of delivery, and <strong className="text-ink">require a continuous, unedited unboxing video</strong> recorded from opening the sealed parcel (as outlined in our Refund Policy).
            </p>
          </section>

          <section className="rounded-2xl bg-card border border-line/40 p-6 sm:p-8 space-y-3 shadow-sm">
            <h2 className="text-xl font-heading text-ink">Shipping &amp; Third-Party Links</h2>
            <p>
              All orders across India ship with <strong className="text-ink">free delivery (zero delivery fee)</strong> through trusted courier partners, typically arriving within 7 days. While we strive for prompt dispatch within 24–48 hours, gadget.ivo is not liable for carrier transit delays beyond our reasonable control. Any external links displayed on this website are independent of gadget.ivo and accessed at your own discretion.
            </p>
          </section>

          <section className="rounded-2xl bg-surface-2/55 border border-line/45 p-6 sm:p-8 space-y-3">
            <h2 className="text-xl font-heading text-ink">Intellectual Property &amp; Liability</h2>
            <p>
              All brand photography, graphics, wordmarks, product descriptions, and layouts on this site are the exclusive property of gadget.ivo and may not be reproduced or redistributed without written consent. gadget.ivo is not liable for indirect, incidental, or consequential damages arising from site access or technical interruptions.
            </p>
            <p className="text-xs sm:text-sm pt-1">
              For any questions regarding these terms, please contact <strong className="text-accent select-all">{BRAND.email}</strong> or call/WhatsApp <strong className="text-ink">{BRAND.whatsappDisplay}</strong>.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
