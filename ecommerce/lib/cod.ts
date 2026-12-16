/**
 * Cash on Delivery: the customer prepays a small advance online and pays the
 * rest to the courier.
 *
 * Advance = ₹50 for every full ₹500 of the order total, minimum ₹50:
 *   up to ₹999       → ₹50
 *   ₹1,000 – 1,499   → ₹100
 *   ₹1,500 – 1,999   → ₹150
 *   ₹2,000 – 2,499   → ₹200
 *   ₹2,500 – 2,999   → ₹250 … and so on.
 *
 * Used by both the checkout page (display) and the server (charging), so the
 * amount the customer sees is the amount they are charged.
 */
export const COD_ADVANCE_STEP = 50;
export const COD_ADVANCE_BAND = 500;

export type PaymentMode = 'prepaid' | 'cod';

export function isPaymentMode(value: unknown): value is PaymentMode {
  return value === 'prepaid' || value === 'cod';
}

export function getCodAdvance(orderTotal: number) {
  const total = Math.max(0, Number(orderTotal) || 0);
  if (total <= 0) return 0;
  const bands = Math.max(1, Math.floor(total / COD_ADVANCE_BAND));
  // Never ask for more than the order itself.
  return Math.min(total, bands * COD_ADVANCE_STEP);
}

export function getCodSplit(orderTotal: number) {
  const total = Math.max(0, Number(orderTotal) || 0);
  const advance = getCodAdvance(total);
  return { advance, balance: Math.max(0, Math.round((total - advance) * 100) / 100) };
}
