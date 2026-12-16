import type { Metadata } from 'next';
import { BRAND } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Learn how we collect, use, and protect your personal information at gadget.ivo.',
  alternates: { canonical: '/privacy-policy' },
};

export default function PrivacyPolicyPage() {
  return (
    <main className="w-full bg-surface text-ink min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 py-12 md:py-16">
        <div className="border-b border-line/45 pb-6 mb-8">
          <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.22em] text-accent block mb-2">
            gadget.ivo Policies
          </span>
          <h1 className="text-3xl md:text-4xl font-heading tracking-tight text-ink">
            Privacy Policy
          </h1>
        </div>

        <div className="space-y-6 font-sans text-sm sm:text-base text-ink-soft leading-relaxed">
          <section className="rounded-2xl bg-surface-2/55 border border-line/45 p-6 sm:p-8 space-y-3">
            <p>
              This Privacy Policy explains how <strong className="text-ink font-semibold">gadget.ivo</strong> collects, uses, stores, and protects your personal information when you visit our storefront, browse our collections, or complete a purchase.
            </p>
            <p>
              This policy does not apply to third-party services or external websites linked from our storefront; please review their respective privacy policies directly.
            </p>
          </section>

          <section className="rounded-2xl bg-card border border-line/40 p-6 sm:p-8 space-y-3 shadow-sm">
            <h2 className="text-xl font-heading text-ink">User Acceptance</h2>
            <p>
              By accessing or using the gadget.ivo storefront, you consent to the collection and processing of your information in accordance with this Privacy Policy and applicable Indian data protection laws, including the Information Technology Act, 2000.
            </p>
          </section>

          <section className="rounded-2xl bg-card border border-line/40 p-6 sm:p-8 space-y-3 shadow-sm">
            <h2 className="text-xl font-heading text-ink">Information We Collect</h2>
            <ol className="list-decimal pl-5 space-y-2.5">
              <li>
                Personal contact details you provide such as your name, email address, phone number, and shipping address to process orders and manage your account.
              </li>
              <li>
                Delivery updates and transaction confirmations received from our logistics partners and encrypted payment gateway (Razorpay). We never store raw card details on our servers.
              </li>
            </ol>
          </section>

          <section className="rounded-2xl bg-card border border-line/40 p-6 sm:p-8 space-y-3 shadow-sm">
            <h2 className="text-xl font-heading text-ink">How We Use Your Information</h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>To fulfil, pack, and deliver your orders across India.</li>
              <li>To send order status updates, tracking links, and customer support responses.</li>
              <li>To prevent unauthorized transactions, fraud, and payment abuse.</li>
              <li>To improve our storefront curation, mobile usability, and customer experience.</li>
            </ul>
          </section>

          <section className="rounded-2xl bg-card border border-line/40 p-6 sm:p-8 space-y-3 shadow-sm">
            <h2 className="text-xl font-heading text-ink">Cookies &amp; Analytics</h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>Essential browser storage is used strictly to preserve your shopping bag and wishlist experience.</li>
              <li>Optional analytics tracking runs only when explicitly permitted through our preferences banner.</li>
              <li>You may update your cookie preference at any time via the &ldquo;Cookie Preferences&rdquo; link in the footer.</li>
            </ul>
          </section>

          <section className="rounded-2xl bg-card border border-line/40 p-6 sm:p-8 space-y-3 shadow-sm">
            <h2 className="text-xl font-heading text-ink">Grievance Officer &amp; Contact Information</h2>
            <p>
              In accordance with the Information Technology Act, 2000 and rules made thereunder, if you have any questions, privacy concerns, or data requests, please reach out to:
            </p>
            <ul className="list-none space-y-1 text-sm">
              <li><strong className="text-ink">Email:</strong> <span className="text-accent select-all">{BRAND.email}</span></li>
              <li><strong className="text-ink">Phone / WhatsApp:</strong> {BRAND.whatsappDisplay}</li>
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}
