'use client';

import { useEffect, useState } from 'react';
import { Star, CheckCircle2 } from 'lucide-react';
import { useUserStore } from '@/store/userStore';
import { NoticeBanner } from '@/components/ui/NoticeBanner';

type ReviewItem = {
  id: string;
  rating: number;
  title: string | null;
  body: string;
  created_at: string;
};

type ProductReviewsProps = {
  productId: string;
  productName: string;
};

export function ProductReviews({ productId, productName }: ProductReviewsProps) {
  const { user, session, setAuthModalOpen } = useUserStore();
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    fetch(`/api/reviews?productId=${encodeURIComponent(productId)}`)
      .then((res) => (res.ok ? res.json() : { reviews: [] }))
      .then((data: { reviews?: ReviewItem[] }) => {
        if (!cancelled) {
          setReviews(data.reviews || []);
        }
      })
      .catch(() => {
        if (!cancelled) setReviews([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [productId]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setNotice(null);

    if (!user || !session?.access_token) {
      setAuthModalOpen(true);
      return;
    }

    if (body.trim().length < 5) {
      setNotice({ tone: 'error', message: 'Please write at least a short review (5+ characters).' });
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/reviews', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          productId,
          rating,
          title: title.trim(),
          body: body.trim(),
        }),
      });

      const payload = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        setNotice({ tone: 'error', message: payload.error || 'Could not submit review.' });
        return;
      }

      setTitle('');
      setBody('');
      setRating(5);
      setNotice({
        tone: 'success',
        message: payload.message || 'Thank you! Your review has been submitted for approval.',
      });
    } catch {
      setNotice({ tone: 'error', message: 'Could not submit review. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div id="reviews" className="space-y-8 font-sans">
      {/* Write a Review */}
      <div className="rounded-2xl border border-line/40 bg-surface-2/50 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-base font-heading font-bold text-ink">Write a Review</h3>
            <p className="text-xs text-ink-soft">
              Purchased {productName}? Share your feedback with other shoppers.
            </p>
          </div>
          {!user && (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="rounded-full bg-accent hover:bg-accent-strong text-white px-5 py-2 text-xs font-semibold transition-colors"
            >
              Sign in to review
            </button>
          )}
        </div>

        {notice && (
          <NoticeBanner tone={notice.tone} className="mb-4" onDismiss={() => setNotice(null)}>
            {notice.message}
          </NoticeBanner>
        )}

        {user && (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <span className="block text-xs font-semibold text-ink mb-1.5">Your Rating</span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setRating(value)}
                    aria-label={`Rate ${value} out of 5 stars`}
                    className="p-0.5 transition-transform hover:scale-110"
                  >
                    <Star
                      className={`w-6 h-6 ${value <= rating ? 'fill-gold text-gold' : 'text-line/50'}`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Review title (optional)"
              className="w-full rounded-xl border border-line/50 bg-card px-3.5 py-2.5 text-xs sm:text-sm text-ink placeholder:text-ink-muted outline-none focus:border-accent"
            />

            <textarea
              rows={3}
              required
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="Tell us what you liked about the product, delivery, or quality..."
              className="w-full rounded-xl border border-line/50 bg-card px-3.5 py-2.5 text-xs sm:text-sm text-ink placeholder:text-ink-muted outline-none focus:border-accent"
            />

            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-accent hover:bg-accent-strong text-white px-6 py-2.5 text-xs font-semibold transition-colors disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Review'}
            </button>
          </form>
        )}
      </div>

      {/* Approved Reviews List */}
      <div className="space-y-4">
        {loading ? (
          <p className="text-xs text-ink-soft">Loading reviews...</p>
        ) : reviews.length === 0 ? (
          <p className="text-xs sm:text-sm text-ink-soft">
            No approved reviews yet. Be the first verified buyer to review this product.
          </p>
        ) : (
          reviews.map((review) => (
            <article
              key={review.id}
              className="rounded-2xl border border-line/35 bg-card p-5 space-y-2 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-0.5 text-gold">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star
                      key={idx}
                      className={`w-4 h-4 ${idx < review.rating ? 'fill-current' : 'text-line/40'}`}
                    />
                  ))}
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-badge/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-badge">
                  <CheckCircle2 className="w-3 h-3" /> Verified Buyer
                </span>
              </div>

              {review.title && <h4 className="text-sm font-bold text-ink">{review.title}</h4>}
              <p className="text-xs sm:text-sm text-ink-soft leading-relaxed">{review.body}</p>
              <p className="text-[11px] text-ink-muted">
                {new Date(review.created_at).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </p>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
