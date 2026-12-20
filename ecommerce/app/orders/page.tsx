'use client';

import { useUserStore } from '@/store/userStore';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Script from 'next/script';
import { NoticeBanner } from '@/components/ui/NoticeBanner';
import { UnboxingVideoModal } from '@/components/modals/UnboxingVideoModal';
import { ArrowRight, CheckCircle2 } from 'lucide-react';

type OrderItem = {
  title: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  variant_title?: string | null;
  product_slug?: string | null;
};
type Order = {
  id: string;
  order_number: number | null;
  financial_status: string;
  fulfillment_status: string;
  grand_total: number;
  cod_balance?: number;
  created_at: string;
  order_items: OrderItem[];
};

function formatPaymentStatus(status: string | null | undefined) {
  if (status === 'partially_paid') return 'COD · advance paid';
  return status || 'Pending';
}

type OrdersResponse = {
  error?: string;
  orders?: Order[];
};

type RetryPaymentResponse = {
  error?: string;
  orderId: string;
  paymentRequestToken?: string | null;
  razorpayOrderId?: string | null;
  amount: number;
  razorpayKeyId: string | null;
};

type VerifyPaymentResponse = {
  error?: string;
};

type CheckoutStatusResponse = {
  error?: string;
};

type OrderNotice = {
  text: string;
  tone: 'error' | 'success' | 'info';
};

type RazorpaySuccessResponse = {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
};

type RazorpayFailureResponse = {
  error?: {
    description?: string;
    metadata?: {
      order_id?: string;
    };
  };
};

type RazorpayCheckoutOptions = {
  key: string | null;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (response: RazorpaySuccessResponse) => void | Promise<void>;
  modal?: {
    ondismiss: () => void;
  };
  theme: {
    color: string;
  };
};

type RazorpayInstance = {
  open: () => void;
  on: (event: 'payment.failed', handler: (response: RazorpayFailureResponse) => void | Promise<void>) => void;
};

type RazorpayConstructor = new (options: RazorpayCheckoutOptions) => RazorpayInstance;

function OrdersPageFallback() {
  return (
    <main className="w-full bg-surface text-ink min-h-screen">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-10 py-8 sm:py-12">
        <h1 className="text-2xl sm:text-3xl font-heading text-ink tracking-tight mb-7 border-b border-line/45 pb-5">
          Order History
        </h1>
        <div className="py-24 text-center">
          <p className="text-sm font-sans text-ink-soft animate-pulse">Loading orders...</p>
        </div>
      </div>
    </main>
  );
}

function OrdersPageContent() {
  const { user, session, setAuthModalOpen } = useUserStore();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [retryingOrderId, setRetryingOrderId] = useState<string | null>(null);
  const [orderNotice, setOrderNotice] = useState<OrderNotice | null>(null);
  const searchParams = useSearchParams();
  const highlightedOrderId = searchParams.get('orderId');
  const checkoutStatus = searchParams.get('status');
  const checkoutMessage = searchParams.get('message');
  const isCodCheckout = searchParams.get('cod') === '1';
  const codBalanceParam = Number(searchParams.get('balance'));
  const codBalance = isCodCheckout && Number.isFinite(codBalanceParam) ? codBalanceParam : null;
  // Show the unboxing-video reminder once per successful payment.
  const [unboxingDismissedFor, setUnboxingDismissedFor] = useState<string | null>(null);
  const isUnboxingOpen = checkoutStatus === 'paid' && unboxingDismissedFor !== (highlightedOrderId || 'paid');
  const unboxingModal = (
    <UnboxingVideoModal
      isOpen={isUnboxingOpen}
      codBalance={codBalance}
      onClose={() => setUnboxingDismissedFor(highlightedOrderId || 'paid')}
    />
  );

  useEffect(() => {
    async function fetchOrders(accessToken: string) {
      setLoading(true);
      setOrderNotice(null);

      try {
        const response = await fetch('/api/orders', {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          cache: 'no-store',
        });

        const payload = await response.json() as OrdersResponse;
        if (!response.ok) {
          throw new Error(payload.error || 'Could not load orders.');
        }

        setOrders(payload.orders || []);
      } catch (error) {
        setOrders([]);
        setOrderNotice({
          tone: 'error',
          text: error instanceof Error ? error.message : 'Could not load orders.',
        });
      } finally {
        setLoading(false);
      }
    }

    if (!user || !session?.access_token) {
      setOrders([]);
      setLoading(false);
      return;
    }

    fetchOrders(session.access_token);
  }, [session?.access_token, user]);

  if (!user) {
    return (
      <main className="w-full bg-surface text-ink min-h-[70vh] flex flex-col items-center justify-center py-24 px-4 text-center">
        <span className="text-accent uppercase tracking-[0.22em] text-xs font-sans font-semibold mb-2.5 block">
          gadget.ivo Account
        </span>
        <h1 className="text-3xl sm:text-4xl font-heading tracking-tight text-ink mb-3">
          Order History
        </h1>
        {checkoutStatus === 'paid' && (
          <div className="mb-6 w-full max-w-md text-left">
            <NoticeBanner tone="success">
              {codBalance
                ? `COD advance received. Your order is confirmed. Pay ₹${Math.round(codBalance).toLocaleString('en-IN')} to the courier on delivery. Please record an unboxing video when you open the parcel.`
                : 'Payment confirmed. Your order is placed. Please record an unboxing video when you open the parcel.'}
            </NoticeBanner>
          </div>
        )}
        <p className="text-xs sm:text-sm font-sans text-ink-soft max-w-sm mb-7 leading-relaxed">
          Sign in to view your orders and track delivery updates.
        </p>
        <button
          onClick={() => setAuthModalOpen(true)}
          className="rounded-full bg-accent hover:bg-accent-strong text-surface px-8 py-3.5 text-xs sm:text-[13px] font-sans font-semibold uppercase tracking-[0.16em] transition-colors shadow-sm"
        >
          Sign In
        </button>
        {unboxingModal}
      </main>
    );
  }

  const checkoutBanner = checkoutMessage || (checkoutStatus === 'pending'
    ? 'Payment was not completed. Your pending order is saved below.'
    : checkoutStatus === 'failed'
      ? 'Payment failed. The related order is marked failed below.'
        : checkoutStatus === 'paid'
          ? codBalance
            ? `COD advance received. Your order is confirmed. Pay ₹${Math.round(codBalance).toLocaleString('en-IN')} to the courier on delivery.`
            : 'Payment confirmed. Your latest order is listed below.'
        : null);

  const checkoutBannerTone: OrderNotice['tone'] = checkoutStatus === 'paid' ? 'success' : checkoutStatus ? 'error' : 'info';

  const routeWithStatus = (
    orderId: string,
    status: 'pending' | 'failed' | 'paid',
    message?: string
  ) => {
    const params = new URLSearchParams({ orderId, status });
    if (message) {
      params.set('message', message);
    }
    router.push(`/orders?${params.toString()}`);
  };

  const handleRetryPayment = async (orderId: string) => {
    setRetryingOrderId(orderId);
    setOrderNotice(null);
    try {
      if (!session?.access_token) {
        throw new Error('Your session expired. Please sign in again.');
      }

      const retryResponse = await fetch('/api/orders/retry', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ orderId }),
      });

      const retryData = await retryResponse.json() as RetryPaymentResponse;
      if (!retryResponse.ok || !retryData.razorpayOrderId) {
        throw new Error(retryData.error || 'Could not start payment retry.');
      }

      let checkoutTerminalStateHandled = false;

      const markFailed = async (razorpayOrderId: string, message: string) => {
        if (checkoutTerminalStateHandled) return;
        checkoutTerminalStateHandled = true;

        try {
          const statusResponse = await fetch('/api/checkout/status', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              orderId,
              amount: retryData.amount / 100,
              razorpayOrderId,
              status: 'failed',
              paymentRequestToken: retryData.paymentRequestToken,
            }),
          });

          const statusData = await statusResponse.json() as CheckoutStatusResponse;
          if (!statusResponse.ok) {
            throw new Error(statusData.error || 'Could not update order status.');
          }
        } catch (statusError) {
          console.error(statusError);
        }

        routeWithStatus(orderId, 'failed', message);
      };

      const RazorpayCtor = (window as Window & { Razorpay?: RazorpayConstructor }).Razorpay;
      if (!RazorpayCtor) {
        throw new Error('Razorpay SDK failed to load.');
      }

      const options: RazorpayCheckoutOptions = {
        key: retryData.razorpayKeyId,
        amount: retryData.amount,
        currency: 'INR',
        name: 'gadget.ivo',
        description: `Retry payment for order #${orderId}`,
        order_id: retryData.razorpayOrderId,
        handler: async (paymentResponse) => {
          try {
            const verifyResponse = await fetch('/api/checkout/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                orderId,
                amount: retryData.amount / 100,
                razorpayOrderId: paymentResponse.razorpay_order_id,
                razorpayPaymentId: paymentResponse.razorpay_payment_id,
                razorpaySignature: paymentResponse.razorpay_signature,
              }),
            });

            const verifyData = await verifyResponse.json() as VerifyPaymentResponse;
            if (!verifyResponse.ok) {
              throw new Error(verifyData.error || 'Payment verification failed.');
            }

            checkoutTerminalStateHandled = true;
            routeWithStatus(orderId, 'paid');
          } catch (verificationError) {
            await markFailed(
              paymentResponse.razorpay_order_id,
              verificationError instanceof Error ? verificationError.message : 'Payment verification failed.'
            );
          }
        },
        modal: {
          ondismiss: () => {
            if (checkoutTerminalStateHandled) return;
            checkoutTerminalStateHandled = true;
            routeWithStatus(orderId, 'pending');
          },
        },
        theme: {
          color: 'var(--accent)',
        },
      };

      const rzp = new RazorpayCtor(options);
      rzp.on('payment.failed', async (failureResponse) => {
        const failureMessage = failureResponse.error?.description || 'Payment failed.';
        const failureOrderId = failureResponse.error?.metadata?.order_id || retryData.razorpayOrderId || '';
        await markFailed(failureOrderId, failureMessage);
      });
      rzp.open();
    } catch (err: unknown) {
      console.error(err);
      setOrderNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not retry payment.',
      });
    } finally {
      setRetryingOrderId(null);
    }
  };

  return (
    <main className="w-full bg-surface text-ink min-h-screen">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-10 py-8 sm:py-12">
        <div className="border-b border-line/45 pb-5 mb-7">
          <span className="text-accent uppercase tracking-[0.22em] text-xs font-sans font-semibold block mb-1">
            Purchases &amp; Tracking
          </span>
          <h1 className="text-2xl sm:text-3xl font-heading tracking-tight text-ink">
            Order History
          </h1>
        </div>

        {checkoutStatus === 'paid' ? (
          <div className="mb-8 rounded-3xl border border-badge/30 bg-card p-8 sm:p-10 text-center shadow-xs">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-badge text-white shadow-sm">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="font-heading text-2xl sm:text-3xl font-bold text-ink">
              Order Placed Successfully!
            </h2>
            <p className="mt-2 text-xs sm:text-sm font-sans text-ink-soft max-w-md mx-auto">
              {highlightedOrderId ? `Your order #${highlightedOrderId.slice(0, 8).toUpperCase()} has been placed. ` : ''}
              {codBalance
                ? `COD advance received. Pay ₹${Math.round(codBalance).toLocaleString('en-IN')} to the courier on delivery.`
                : 'Payment confirmed. Please record an unboxing video when you open the parcel.'}
            </p>
            <div className="mt-5 flex justify-center">
              <a
                href="#orders-list"
                className="inline-flex items-center gap-2 rounded-full bg-accent hover:bg-accent-strong text-white px-7 py-3 text-xs sm:text-sm font-sans font-semibold transition-all shadow-sm"
              >
                <span>Track Order</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>
        ) : checkoutBanner ? (
          <NoticeBanner tone={checkoutBannerTone} className="mb-8">
            {checkoutBanner}
          </NoticeBanner>
        ) : null}

        {orderNotice && (
          <NoticeBanner
            tone={orderNotice.tone}
            className="mb-8"
            onDismiss={() => setOrderNotice(null)}
          >
            {orderNotice.text}
          </NoticeBanner>
        )}

        {loading ? (
          <div className="py-24 text-center">
            <p className="text-sm font-sans text-ink-soft animate-pulse">Loading orders...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl border border-line/45 bg-card py-20 px-4 text-center max-w-xl mx-auto shadow-sm">
            <h2 className="text-xl font-heading text-ink mb-2">No Past Orders Found</h2>
            <p className="text-xs sm:text-sm font-sans text-ink-soft max-w-md mx-auto mb-6 leading-relaxed">
              You haven&apos;t placed any orders yet. Explore our latest gadgets.
            </p>
            <Link
              href="/products"
              className="rounded-full bg-accent hover:bg-accent-strong text-surface px-8 py-3 text-xs sm:text-[13px] font-sans font-semibold uppercase tracking-[0.16em] inline-block transition-colors shadow-sm"
            >
              Start Shopping
            </Link>
          </div>
        ) : (
          <div id="orders-list" className="space-y-5">
            {orders.map((order) => (
              <div
                key={order.id}
                className={`rounded-2xl border p-6 bg-card shadow-sm ${
                  highlightedOrderId === order.id ? 'border-accent ring-1 ring-accent/25' : 'border-line/45'
                }`}
              >
                <div className="flex flex-wrap justify-between gap-4 mb-5 pb-5 border-b border-line/35">
                  <div>
                    <h3 className="font-heading text-lg text-ink">Order #{order.order_number || order.id.slice(0, 8)}</h3>
                    <p className="text-ink-soft font-sans text-xs mt-0.5">{new Date(order.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-sans font-semibold text-base text-accent-strong tabular-nums">
                      ₹{order.grand_total?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00'}
                    </p>
                    <span className="inline-block mt-1 text-[10px] font-sans font-semibold uppercase tracking-wider text-accent-strong bg-surface-2 px-2.5 py-0.5 rounded-full">
                      {formatPaymentStatus(order.financial_status)} • {order.fulfillment_status || 'Processing'}
                    </span>
                    {order.financial_status === 'partially_paid' && (order.cod_balance ?? 0) > 0 && (
                      <p className="mt-1 text-[11px] font-sans text-ink-soft">
                        Pay ₹{(order.cod_balance ?? 0).toFixed(0)} on delivery
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  {order.order_items?.map((item: OrderItem, idx: number) => (
                    <div key={idx} className="flex flex-wrap justify-between items-center gap-3 text-xs sm:text-sm font-sans">
                      <span className="text-ink-soft">
                        {item.quantity}x {item.title}
                        {item.variant_title && item.variant_title !== 'Default Variant' ? ` • ${item.variant_title}` : ''}
                      </span>
                      <div className="flex items-center gap-3">
                        {(order.financial_status === 'paid' || order.financial_status === 'partially_paid') && item.product_slug && (
                          <Link
                            href={`/product/${item.product_slug}#reviews`}
                            className="rounded-full border border-accent/40 bg-surface-2 px-3 py-1 text-[11px] font-semibold text-accent hover:bg-accent hover:text-white transition-colors"
                          >
                            Write a Review
                          </Link>
                        )}
                        <span className="font-semibold text-ink tabular-nums">₹{item.unit_price?.toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                  ))}
                </div>

                {(order.financial_status === 'pending' || order.financial_status === 'failed') && (
                  <div className="mt-5 pt-5 border-t border-line/35 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleRetryPayment(order.id)}
                      disabled={retryingOrderId === order.id}
                      className="rounded-full bg-accent hover:bg-accent-strong text-surface px-6 py-2.5 text-xs font-sans font-semibold uppercase tracking-[0.14em] transition-colors disabled:opacity-50"
                    >
                      {retryingOrderId === order.id ? 'Opening...' : 'Complete Payment'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />
      </div>
      {unboxingModal}
    </main>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<OrdersPageFallback />}>
      <OrdersPageContent />
    </Suspense>
  );
}
