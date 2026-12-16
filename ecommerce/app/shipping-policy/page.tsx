import type { Metadata } from 'next';
import { BRAND } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'Shipping & Store Policy',
  description: 'Learn about Pan-India shipping rates, dispatch timelines, and gadget.ivo store policies.',
  alternates: { canonical: '/shipping-policy' },
};

export default function ShippingPolicyPage() {
  return (
    <main className="w-full bg-surface text-ink min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 py-12 md:py-16">
        <div className="border-b border-line/45 pb-6 mb-8">
          <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.22em] text-accent block mb-2">
            gadget.ivo Policies
          </span>
          <h1 className="text-3xl md:text-4xl font-heading tracking-tight text-ink">
            Shipping &amp; Store Policy
          </h1>
        </div>

        <div className="space-y-6 font-sans text-sm sm:text-base text-ink-soft leading-relaxed">
          <section className="rounded-2xl bg-card border border-line/40 p-6 sm:p-8 space-y-5 shadow-sm">
            <h2 className="text-xl font-heading text-ink border-b border-line/35 pb-3">Shipping &amp; Delivery</h2>
            <div className="space-y-4">
              <div>
                <h3 className="text-sm sm:text-base font-semibold text-ink mb-1">1. Do you deliver Pan-India?</h3>
                <p>Yes, we are delighted to ship across 28,000+ pin codes throughout India via trusted express logistics partners.</p>
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-semibold text-ink mb-1">2. Processing &amp; Delivery Timelines</h3>
                <p>Each order is carefully inspected, hand-packed, and dispatched within 24–48 hours. Standard delivery across India typically arrives within 7 days, depending on your location.</p>
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-semibold text-ink mb-1.5">3. Shipping Charges</h3>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li><strong className="text-ink">Orders of ₹999 and above:</strong> Complimentary FREE Shipping</li>
                  <li><strong className="text-ink">Orders under ₹999:</strong> Flat ₹69 delivery charge across India</li>
                </ul>
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-semibold text-ink mb-1">4. Order Tracking</h3>
                <p>Tracking details are shared automatically via email and WhatsApp once your parcel is dispatched, and remain available anytime inside your My Orders dashboard.</p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl bg-card border border-line/40 p-6 sm:p-8 space-y-5 shadow-sm">
            <h2 className="text-xl font-heading text-ink border-b border-line/35 pb-3">Payments &amp; Security</h2>
            <div className="space-y-4">
              <div>
                <h3 className="text-sm sm:text-base font-semibold text-ink mb-1">1. Accepted Payment Methods</h3>
                <p>We gladly accept UPI, Credit &amp; Debit Cards (Visa, Mastercard, RuPay, Amex), Net Banking, and Digital Wallets through our 256-bit SSL encrypted Razorpay checkout.</p>
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-semibold text-ink mb-1">2. Cash on Delivery (COD)</h3>
                <p>Pay the full amount online via Razorpay (UPI, Credit/Debit Cards, Net Banking and Wallets), or choose Cash on Delivery (COD). For COD, a small advance is paid online to confirm the order: &#8377;50 for orders up to &#8377;999, &#8377;100 for &#8377;1,000&#8211;1,499, &#8377;150 for &#8377;1,500&#8211;1,999, and a further &#8377;50 for every additional &#8377;500. The advance is adjusted against your order total, and the balance is paid to the courier on delivery. If a COD parcel is refused or not accepted at delivery, the advance is not refunded, as it covers the two-way shipping cost.</p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl bg-surface-2/55 border border-line/45 p-6 sm:p-8 space-y-4">
            <h2 className="text-xl font-heading text-ink border-b border-line/40 pb-3">Warranty &amp; Support</h2>
            <p>
              Every product ships sealed with its original box and invoice, and is covered by the brand or seller warranty shown on its product page. Need assistance with an order? Message us on WhatsApp at <strong className="text-ink">{BRAND.whatsappDisplay}</strong> or email{' '}
              <strong className="text-accent">{BRAND.email}</strong>.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
