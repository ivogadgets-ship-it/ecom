'use client';

import { X, Clock } from 'lucide-react';
import { useState } from 'react';
import Image from 'next/image';
import { resolveDisplayImage } from '@/components/ui/ImagePlaceholder';
import { NoticeBanner } from '@/components/ui/NoticeBanner';

interface PreorderModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: {
    id: string;
    name: string;
    image: string;
    price: number;
    expectedDate?: string;
  };
  onConfirm: (details: { email: string; name: string; phone: string }) => Promise<void>;
  error?: string | null;
  defaultEmail?: string;
  defaultName?: string;
  defaultPhone?: string;
  loading?: boolean;
}

export function PreorderModal({
  isOpen,
  onClose,
  product,
  onConfirm,
  error,
  defaultEmail,
  defaultName,
  defaultPhone,
  loading = false,
}: PreorderModalProps) {
  const [email, setEmail] = useState(defaultEmail || '');
  const [name, setName] = useState(defaultName || '');
  const [phone, setPhone] = useState(defaultPhone || '');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onConfirm({ email, name, phone });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 backdrop-blur-sm animate-in fade-in px-4">
      <div className="w-full max-w-md rounded-2xl bg-surface border border-line/50 flex flex-col p-6 sm:p-7 animate-in zoom-in-95 duration-200 shadow-2xl">
        <div className="flex items-center justify-between border-b border-line/35 pb-4 mb-6">
          <div className="flex items-center gap-2.5">
            <Clock className="w-5 h-5 text-line" />
            <h2 className="text-xl sm:text-2xl font-heading font-normal text-ink">Reserve Preorder</h2>
          </div>
          <button type="button" aria-label="Close preorder dialog" onClick={onClose} className="p-2 rounded-full text-ink-soft hover:text-accent hover:bg-surface-2/60 transition-colors -mr-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex gap-4 mb-6 rounded-2xl bg-card border border-line/40 p-3.5">
          <div className="relative aspect-square w-20 overflow-hidden rounded-xl bg-surface-2/45 shrink-0 border border-line/35">
             <Image src={resolveDisplayImage(product.image)} alt={product.name} fill className="object-cover" />
          </div>
          <div className="flex flex-col justify-center">
            <h3 className="font-heading text-lg text-ink leading-snug">{product.name}</h3>
            <p className="font-sans text-sm font-semibold text-ink mt-0.5 tabular-nums">₹{product.price.toFixed(0)}</p>
            <p className="font-sans text-xs mt-1.5 text-accent font-medium">Expected Dispatch: {product.expectedDate || 'Late next month'}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-sm font-sans mt-1">
          <p className="text-xs sm:text-sm text-ink-soft leading-relaxed mb-3">
            This product is currently on preorder. Reserve yours now and we will notify you as soon as it is ready to ship.
          </p>

          {error && (
            <NoticeBanner tone="error">
              {error}
            </NoticeBanner>
          )}

          <input
            required
            type="text"
            placeholder="Your full name"
            value={name}
            onChange={e => setName(e.target.value)}
            disabled={loading}
            className="w-full bg-card border border-line/60 rounded-xl px-4 py-3 outline-none focus:border-accent transition-colors text-ink placeholder:text-ink-muted"
          />

          <input
            required
            type="email"
            placeholder="Enter your email to reserve"
            value={email}
            onChange={e => setEmail(e.target.value)}
            disabled={loading}
            className="w-full bg-card border border-line/60 rounded-xl px-4 py-3 outline-none focus:border-accent transition-colors text-ink placeholder:text-ink-muted"
          />

          <input
            required
            type="tel"
            placeholder="Phone number"
            value={phone}
            onChange={e => setPhone(e.target.value)}
            disabled={loading}
            className="w-full bg-card border border-line/60 rounded-xl px-4 py-3 outline-none focus:border-accent transition-colors text-ink placeholder:text-ink-muted"
          />

          <button
            type="submit"
            disabled={!name || !email || !phone || loading}
            className="w-full rounded-full bg-accent hover:bg-accent-strong text-surface py-3.5 text-xs font-semibold tracking-[0.16em] uppercase transition-all shadow-sm disabled:opacity-50"
          >
            {loading ? 'Reserving...' : 'Confirm Reservation'}
          </button>
        </form>
      </div>
    </div>
  );
}
