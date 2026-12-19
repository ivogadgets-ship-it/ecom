import type { Metadata } from 'next';
import { ShieldAlert } from 'lucide-react';
import { BRAND } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'Refund and Return Policy',
  description: 'Our refund, return, and cancellation policies for all gadget.ivo orders.',
  alternates: { canonical: '/refund-policy' },
};

export default function RefundPolicyPage() {
  return (
    <main className="w-full bg-surface text-ink min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 py-12 md:py-16">
        <div className="border-b border-line/45 pb-6 mb-8">
          <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.22em] text-accent block mb-2">
            gadget.ivo Policies
          </span>
          <h1 className="text-3xl md:text-4xl font-heading tracking-tight text-ink">
            Refund &amp; Return Policy
          </h1>
        </div>

        <div className="rounded-2xl bg-surface-2/65 border border-line/50 p-6 md:p-8 mb-8">
          <h2 className="text-ink text-xl font-heading mb-2 flex items-center gap-2.5">
            <ShieldAlert className="w-5 h-5 text-accent" strokeWidth={1.5} />
            <span>Replacement-First Policy</span>
          </h2>
          <p className="mb-1.5 text-accent-strong text-xs font-sans font-semibold uppercase tracking-[0.16em]">
            Prepaid &amp; COD Orders &bull; Unboxing Video Required
          </p>
          <p className="text-ink-soft text-sm font-sans leading-relaxed">
            Electronics can&apos;t be resold once the seal is broken, so we don&apos;t accept change-of-mind returns. If a product arrives damaged, wrong or dead on arrival (DOA), we&apos;ll replace it at no cost.
          </p>
        </div>

        <div className="space-y-6 font-sans text-sm sm:text-base text-ink-soft leading-relaxed">
          <section className="rounded-2xl bg-card border border-line/40 p-6 sm:p-8 space-y-3 shadow-sm">
            <h2 className="text-xl font-heading text-ink">Payment Policy</h2>
            <p>
              Pay the full amount online via Razorpay (UPI, Credit/Debit Cards, Net Banking and Wallets), or choose Cash on Delivery (COD). For COD, a small advance is paid online to confirm the order: &#8377;50 for orders up to &#8377;999, &#8377;100 for &#8377;1,000&#8211;1,499, &#8377;150 for &#8377;1,500&#8211;1,999, and a further &#8377;50 for every additional &#8377;500. The advance is adjusted against your order total, and the balance is paid to the courier on delivery. If a COD parcel is refused or not accepted at delivery, the advance is not refunded, as it covers the two-way shipping cost.
            </p>
          </section>

          <section className="rounded-2xl bg-card border border-line/40 p-6 sm:p-8 space-y-3 shadow-sm">
            <h2 className="text-xl font-heading text-ink">Returns &amp; Refunds</h2>
            <p>
              We do not accept returns or refunds for change of mind, compatibility mistakes or opened products with a broken seal. Please check model compatibility and specifications before ordering. Our support team is happy to help you choose. Defects that appear after the replacement window are handled under the brand or seller warranty.
            </p>
          </section>

          <section className="rounded-2xl bg-card border border-line/40 p-6 sm:p-8 space-y-3 shadow-sm">
            <h2 className="text-xl font-heading text-ink">Damaged, Wrong or Defective Items</h2>
            <p>
              In the rare event your order arrives damaged in transit, contains the wrong item, or is dead on arrival (DOA), a <strong className="text-ink">continuous, unedited unboxing video</strong> is mandatory for any return or replacement request. Please write to{' '}
              <strong className="text-accent select-all">{BRAND.email}</strong> or message our support team within{' '}
              <strong className="text-ink">48 hours of delivery</strong> with:
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Your order reference number</li>
              <li>A continuous, unedited unboxing video recorded from before opening the sealed outer parcel (clearly showing the shipping label and the issue, with no cuts or pauses)</li>
              <li>Clear photographs of the product and packaging</li>
            </ul>
            <p>
              Requests without a complete unboxing video cannot be accepted for return or replacement. Once verified, we will arrange a free replacement at zero delivery or pickup cost. In exceptional cases where a replacement is unavailable and a refund is approved, the amount will be credited back to your original payment method via Razorpay within <strong className="text-ink">5–7 business days</strong>.
            </p>
          </section>

          <section className="rounded-2xl bg-card border border-line/40 p-6 sm:p-8 space-y-3 shadow-sm">
            <h2 className="text-xl font-heading text-ink">Order Cancellation</h2>
            <p>
              If you need to cancel an order, please reach out to{' '}
              <strong className="text-accent select-all">{BRAND.email}</strong> as soon as possible. Orders can be cancelled prior to courier dispatch; once your parcel has been handed over to our delivery partner, we are unfortunately unable to cancel it.
            </p>
            <p className="text-xs sm:text-sm pt-1 text-ink-soft">
              Operated by <strong className="text-ink">gadget.ivo</strong> &bull; Support: <strong className="text-accent select-all">{BRAND.email}</strong> &bull; {BRAND.whatsappDisplay}
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
