import { NextResponse } from 'next/server';
import type { CartItemInput, CheckoutData } from '@/lib/api/order';
import {
  createPendingOrder,
  ensureOrderPaymentRequestToken,
  getRazorpay,
  hasRazorpayCredentials,
  upsertPaymentRecord,
} from '@/lib/server/checkout';
import { linkCheckoutSessionToOrder } from '@/lib/server/checkout-sessions';
import { isPaymentMode } from '@/lib/cod';

export async function POST(req: Request) {
  try {
    const { data, items } = await req.json() as {
      data: CheckoutData;
      items: CartItemInput[];
    };

    if (!hasRazorpayCredentials()) {
      return NextResponse.json(
        { error: 'Online payments are temporarily unavailable. Please try again later.' },
        { status: 503 }
      );
    }

    // Never trust anything but the two known modes from the browser.
    data.paymentMode = isPaymentMode(data?.paymentMode) ? data.paymentMode : 'prepaid';

    // Server will recompute pricing/stock, coupon validity and the COD advance
    const { orderId, amountDue, isCod, codAdvance, codBalance, customerId } = await createPendingOrder(data, items);
    await linkCheckoutSessionToOrder(data.checkoutToken, orderId, customerId);
    const paymentRequestToken = await ensureOrderPaymentRequestToken(orderId);
    const amountInPaise = Math.round(amountDue * 100);

    if (amountInPaise <= 0) {
      return NextResponse.json(
        { error: 'Order total must be greater than zero.' },
        { status: 400 }
      );
    }

    const razorpay = getRazorpay();
    const razorpayOrder = await razorpay.orders.create({
      amount: amountInPaise,
      currency: 'INR',
      receipt: orderId.substring(0, 40),
    });

    await upsertPaymentRecord({
      orderId,
      provider: 'razorpay',
      providerReference: razorpayOrder.id,
      amount: amountDue,
      status: 'pending',
    });

    return NextResponse.json({
      success: true,
      orderId,
      paymentRequestToken,
      razorpayOrderId: razorpayOrder.id,
      amount: amountInPaise,
      paymentMode: isCod ? 'cod' : 'prepaid',
      codAdvance,
      codBalance,
      razorpayKeyId: process.env.RAZORPAY_KEY_ID || null,
    });
  } catch (err: unknown) {
    console.error('Serverside Checkout Error', err);
    const errObj = err && typeof err === 'object' ? (err as Record<string, unknown>) : null;
    const nestedError =
      errObj?.error && typeof errObj.error === 'object'
        ? (errObj.error as Record<string, unknown>)
        : null;
    const rawMessage =
      (err instanceof Error && err.message) ||
      (typeof nestedError?.description === 'string' && nestedError.description) ||
      (typeof errObj?.message === 'string' && errObj.message) ||
      'Server process crashed.';

    const isUserFacingError =
      typeof rawMessage === 'string' && (
        rawMessage.includes('Coupon') ||
        rawMessage.includes('coupon') ||
        rawMessage.includes('stock') ||
        rawMessage.includes('Variant') ||
        rawMessage.includes('variant') ||
        rawMessage.includes('Order total') ||
        rawMessage.includes('No variants provided') ||
        rawMessage.includes('Each cart item must include a variant') ||
        rawMessage.includes('sample or outdated item') ||
        rawMessage.includes('Authentication failed') ||
        rawMessage.includes('Razorpay')
      );

    return NextResponse.json(
      { error: isUserFacingError ? rawMessage : `Checkout error: ${rawMessage}` },
      { status: isUserFacingError ? 400 : 500 }
    );
  }
}
