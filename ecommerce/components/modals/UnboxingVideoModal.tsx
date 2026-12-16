'use client';

import { useEffect, useRef } from 'react';
import { CheckCircle2, PackageOpen, Video, X } from 'lucide-react';
import { BRAND, whatsappLink } from '@/lib/brand';

type UnboxingVideoModalProps = {
  isOpen: boolean;
  onClose: () => void;
  /** Set for Cash on Delivery orders: the amount still to pay the courier. */
  codBalance?: number | null;
};

const STEPS = [
  'Start recording before you cut the tape. Show the sealed parcel and its shipping label on camera.',
  'Record in one continuous take. Don’t pause or edit the video.',
  'Show every item, the box seal and the product turning on.',
  'Keep the video until you’re happy with your order. Damage, missing-item and wrong-item claims need it.',
];

export function UnboxingVideoModal({ isOpen, onClose, codBalance }: UnboxingVideoModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    closeButtonRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const hasBalance = typeof codBalance === 'number' && codBalance > 0;

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="unboxing-title"
        onClick={(event) => event.stopPropagation()}
        className="neon-box relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-line bg-card p-6 text-left font-sans text-sm text-ink shadow-2xl sm:p-8"
      >
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 rounded-full p-1.5 text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>

        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400">
          <CheckCircle2 className="h-4 w-4" /> Payment successful
        </p>
        {hasBalance && (
          <p className="mt-2 text-xs text-ink-soft">
            Your COD order is confirmed. Please keep <strong className="text-ink">₹{Math.round(codBalance).toLocaleString('en-IN')}</strong> ready to pay the courier on delivery.
          </p>
        )}

        <div className="mt-5 flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2">
            <Video className="h-5 w-5 text-accent" strokeWidth={1.5} />
          </span>
          <h2 id="unboxing-title" className="neon-text font-heading text-xl leading-tight sm:text-2xl">
            Record an unboxing video
          </h2>
        </div>
        <p className="mt-3 leading-relaxed text-ink-soft">
          When your parcel arrives, please record a video while you open it. It protects you: we need it to
          approve any claim for transit damage, missing items or a wrong product.
        </p>

        <ol className="mt-5 space-y-3">
          {STEPS.map((step, index) => (
            <li key={step} className="flex gap-3">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-surface">
                {index + 1}
              </span>
              <span className="leading-relaxed text-ink-soft">{step}</span>
            </li>
          ))}
        </ol>

        <p className="mt-5 flex items-start gap-2 rounded-xl border border-line/60 bg-surface-2/60 p-3 text-xs leading-relaxed text-ink-soft">
          <PackageOpen className="mt-0.5 h-4 w-4 shrink-0 text-accent" strokeWidth={1.5} />
          <span>
            Problem with your order? Send the video within 48 hours of delivery on{' '}
            <a href={whatsappLink('Hi, I have an issue with my order. Sharing my unboxing video.')} target="_blank" rel="noopener noreferrer" className="font-semibold text-ink underline underline-offset-4">
              WhatsApp {BRAND.whatsappDisplay}
            </a>
            .
          </span>
        </p>

        <button type="button" onClick={onClose} className="btn-primary mt-6 w-full rounded-full py-3.5 text-xs font-semibold uppercase tracking-[0.16em]">
          Got it
        </button>
      </div>
    </div>
  );
}
