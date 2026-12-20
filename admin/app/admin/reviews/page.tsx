import Link from 'next/link'
import { getReviews, updateReviewStatus } from '@/lib/actions/review-actions'
import { CheckCircle, Ban, ShieldAlert, Star } from 'lucide-react'

const STATUSES = ['pending', 'approved', 'rejected', 'spam'] as const

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
    const { status = 'pending' } = await searchParams
    const { data: reviews, error } = await getReviews(status)

    return (
        <div className="mx-auto max-w-4xl space-y-4 sm:space-y-6">
            <h1 className="text-xl font-bold text-gray-900 sm:text-2xl">Reviews</h1>

            {/* Status tabs: full-width segmented control on phones */}
            <nav className="grid grid-cols-4 gap-1 rounded-xl bg-gray-100 p-1 sm:inline-grid sm:w-auto">
                {STATUSES.map((s) => (
                    <Link
                        key={s}
                        href={`/admin/reviews?status=${s}`}
                        aria-current={status === s ? 'page' : undefined}
                        className={`flex min-h-10 items-center justify-center rounded-lg px-3 text-sm font-medium capitalize transition-colors ${
                            status === s ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
                        }`}
                    >
                        {s}
                    </Link>
                ))}
            </nav>

            {error && (
                <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
            )}

            {reviews.length === 0 && !error ? (
                <div className="rounded-xl border border-gray-200 bg-white px-4 py-12 text-center text-sm text-gray-500">
                    No {status} reviews.
                </div>
            ) : (
                <ul className="space-y-3">
                    {reviews.map((review) => {
                        const rating = Number(review.rating ?? 0)
                        return (
                            <li key={review.id} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
                                <div className="flex items-start justify-between gap-3">
                                    <p className="min-w-0 text-sm font-semibold text-gray-900">{review.products?.title || 'Product'}</p>
                                    <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold capitalize text-gray-600">
                                        {review.status}
                                    </span>
                                </div>
                                {review.rating != null && (
                                    <div className="mt-1 flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
                                        {Array.from({ length: 5 }).map((_, i) => (
                                            <Star key={i} className={`h-4 w-4 ${i < rating ? 'fill-amber-400 text-amber-400' : 'text-gray-200'}`} />
                                        ))}
                                    </div>
                                )}
                                {review.body && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-gray-700">{review.body}</p>}

                                <div className="mt-4 grid grid-cols-3 gap-2 sm:flex sm:justify-end">
                                    {review.status !== 'approved' && (
                                        <form action={updateReviewStatus.bind(null, review.id, 'approved')}>
                                            <button className="inline-flex min-h-10 w-full items-center justify-center rounded-lg bg-green-600 px-3 text-xs font-semibold text-white hover:bg-green-700">
                                                <CheckCircle className="mr-1 h-4 w-4" /> Approve
                                            </button>
                                        </form>
                                    )}
                                    {review.status !== 'rejected' && (
                                        <form action={updateReviewStatus.bind(null, review.id, 'rejected')}>
                                            <button className="inline-flex min-h-10 w-full items-center justify-center rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700">
                                                <ShieldAlert className="mr-1 h-4 w-4" /> Reject
                                            </button>
                                        </form>
                                    )}
                                    {review.status !== 'spam' && (
                                        <form action={updateReviewStatus.bind(null, review.id, 'spam')}>
                                            <button className="inline-flex min-h-10 w-full items-center justify-center rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700">
                                                <Ban className="mr-1 h-4 w-4" /> Spam
                                            </button>
                                        </form>
                                    )}
                                </div>
                            </li>
                        )
                    })}
                </ul>
            )}
        </div>
    )
}
