import { createClient } from '@supabase/supabase-js';
import { getSiteUrl } from '@/lib/server/site-url';
import { BRAND } from '@/lib/brand';
import { escapeHtml, sendResendEmail } from '@/lib/server/resend';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

type StoreMailContext = {
  storeName: string;
  storeEmail: string | null;
};

type OrderItemRow = {
  id: string;
  title?: string | null;
  variant_title?: string | null;
  sku?: string | null;
  quantity: number;
  unit_price?: number | string | null;
  total_price?: number | string | null;
  discount_amount?: number | string | null;
};

type OrderEmailRow = {
  id: string;
  order_number?: number | null;
  guest_name?: string | null;
  guest_email?: string | null;
  guest_phone?: string | null;
  created_at: string;
  status?: string | null;
  financial_status?: string | null;
  payment_method?: string | null;
  notes?: string | null;
  grand_total?: number | null;
  cod_advance_amount?: number | null;
  cod_balance_amount?: number | null;
  subtotal?: number | null;
  discount_total?: number | null;
  shipping_total?: number | null;
  tax_total?: number | null;
  currency?: string | null;
  shipping_address?: Record<string, unknown> | null;
  billing_address?: Record<string, unknown> | null;
  order_items?: OrderItemRow[] | null;
};

function formatCurrency(amount: number, currency = 'INR') {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `₹${amount.toFixed(2)}`;
  }
}

function formatAddress(address?: Record<string, unknown> | null) {
  if (!address || typeof address !== 'object') {
    return [];
  }

  const keys = [
    'name',
    'full_name',
    'line1',
    'address_line1',
    'address1',
    'line2',
    'address_line2',
    'address2',
    'city',
    'state',
    'postal_code',
    'pincode',
    'zip',
    'country',
    'phone',
  ];

  const seen = new Set<string>();
  const ordered: string[] = [];

  for (const key of keys) {
    const value = address[key];
    if (typeof value === 'string' && value.trim().length > 0) {
      const clean = value.trim();
      if (!seen.has(clean)) {
        seen.add(clean);
        ordered.push(clean);
      }
    }
  }

  return ordered.length > 0
    ? ordered
    : Object.values(address).filter(
        (value): value is string => typeof value === 'string' && value.trim().length > 0
      );
}

function addressesMatch(a: string[], b: string[]) {
  if (a.length !== b.length) return false;
  return a.every((line, idx) => line.toLowerCase() === (b[idx] || '').toLowerCase());
}

function formatOrderDate(value: string) {
  try {
    return new Date(value).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return new Date(value).toLocaleDateString();
  }
}

async function getStoreMailContext(): Promise<StoreMailContext> {
  const { data } = await supabaseAdmin
    .from('app_settings')
    .select('store_name, store_email')
    .single();

  return {
    storeName: data?.store_name || BRAND.name,
    storeEmail: data?.store_email || null,
  };
}

async function getOrderForEmail(orderId: string): Promise<OrderEmailRow | null> {
  const { data, error } = await supabaseAdmin
    .from('orders')
    .select(`
      id,
      order_number,
      guest_name,
      guest_email,
      guest_phone,
      created_at,
      status,
      financial_status,
      payment_method,
      notes,
      grand_total,
      cod_advance_amount,
      cod_balance_amount,
      subtotal,
      discount_total,
      shipping_total,
      tax_total,
      currency,
      shipping_address,
      billing_address,
      order_items (
        id,
        title,
        variant_title,
        sku,
        quantity,
        unit_price,
        total_price,
        discount_amount
      )
    `)
    .eq('id', orderId)
    .single();

  if (error || !data) {
    return null;
  }

  return data as OrderEmailRow;
}

function buildInvoiceHtml(order: OrderEmailRow, store: StoreMailContext, orderUrl: string | null) {
  const currency = order.currency || 'INR';
  const itemRows = (order.order_items || [])
    .map((item) => {
      const metaParts = [
        item.variant_title?.trim() || null,
        item.sku?.trim() ? `SKU: ${item.sku.trim()}` : null,
      ].filter((part): part is string => Boolean(part));

      return `
        <tr>
          <td style="padding:12px 0;border-bottom:1px solid #e5e7eb;color:#111827;vertical-align:top;">
            <div style="font-weight:600;color:#111827;">${escapeHtml(item.title || 'Item')}</div>
            ${metaParts.length > 0 ? `<div style="margin-top:3px;font-size:12px;color:#6b7280;">${escapeHtml(metaParts.join(' • '))}</div>` : ''}
          </td>
          <td style="padding:12px 8px;border-bottom:1px solid #e5e7eb;text-align:right;color:#4b5563;vertical-align:top;">${item.quantity}</td>
          <td style="padding:12px 8px;border-bottom:1px solid #e5e7eb;text-align:right;color:#4b5563;vertical-align:top;">${escapeHtml(formatCurrency(Number(item.unit_price || 0), currency))}</td>
          <td style="padding:12px 0;border-bottom:1px solid #e5e7eb;text-align:right;color:#111827;font-weight:700;vertical-align:top;">${escapeHtml(formatCurrency(Number(item.total_price || 0), currency))}</td>
        </tr>
      `;
    })
    .join('');

  const shippingAddress = formatAddress(order.shipping_address);
  const billingAddress = formatAddress(order.billing_address);
  const showBillingAddress = billingAddress.length > 0 && !addressesMatch(shippingAddress, billingAddress);

  const orderLabel = order.order_number ? `#${order.order_number}` : order.id.slice(0, 8);
  const subtotal = Number(order.subtotal || 0);
  const discount = Number(order.discount_total || 0);
  const tax = Number(order.tax_total || 0);
  const shipping = Number(order.shipping_total || 0);
  const total = Number(order.grand_total || 0);
  const codAdvance = Number(order.cod_advance_amount || 0);
  const codBalance = Number(order.cod_balance_amount || 0);
  const isCod = codAdvance > 0 || (order.payment_method || '').toUpperCase() === 'COD';
  const paymentMethodLabel = isCod ? 'Cash on Delivery (Partial Advance Paid)' : order.payment_method || 'Online Payment';
  const paymentStatusLabel = isCod ? 'Advance Paid' : (order.financial_status || 'Paid').replace(/_/g, ' ');
  const orderStatusLabel = (order.status || 'processing').replace(/_/g, ' ');

  return `
    <div style="background:#f7f4ef;padding:40px 16px;font-family:Arial,sans-serif;color:#1f2937;">
      <div style="max-width:720px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:28px;overflow:hidden;">
        <div style="background:#111827;padding:28px 32px;color:#f9fafb;">
          <div style="font-size:12px;letter-spacing:3px;text-transform:uppercase;opacity:0.8;">${escapeHtml(store.storeName)}</div>
          <h1 style="margin:12px 0 0;font-size:28px;line-height:1.2;">Order Confirmed &amp; Invoice</h1>
          <p style="margin:10px 0 0;font-size:15px;line-height:1.6;color:#d1d5db;">${
            isCod
              ? `Thank you for your purchase! Your Cash on Delivery order ${escapeHtml(orderLabel)} is confirmed. Please pay ${escapeHtml(formatCurrency(codBalance, currency))} to the courier on delivery.`
              : `Thank you for your purchase! Your order ${escapeHtml(orderLabel)} has been paid successfully and is now being processed.`
          }</p>
        </div>
        <div style="padding:32px;">
          <table style="width:100%;border-collapse:collapse;">
            <tr>
              <td style="vertical-align:top;width:50%;padding-right:16px;">
                <p style="margin:0;color:#6b7280;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;">Customer Details</p>
                <p style="margin:8px 0 0;font-size:18px;font-weight:700;color:#111827;">${escapeHtml(order.guest_name || 'Customer')}</p>
                <p style="margin:4px 0 0;font-size:14px;color:#4b5563;">${escapeHtml(order.guest_email || '-')}</p>
                <p style="margin:4px 0 0;font-size:14px;color:#4b5563;">${escapeHtml(order.guest_phone || '-')}</p>
              </td>
              <td style="vertical-align:top;width:50%;padding-left:16px;">
                <p style="margin:0;color:#6b7280;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;">Order Details</p>
                <p style="margin:8px 0 0;font-size:18px;font-weight:700;color:#111827;">Order ${escapeHtml(orderLabel)}</p>
                <p style="margin:4px 0 0;font-size:14px;color:#4b5563;">Date: ${escapeHtml(formatOrderDate(order.created_at))}</p>
                <p style="margin:4px 0 0;font-size:14px;color:#4b5563;">Status: <span style="text-transform:capitalize;font-weight:600;color:#111827;">${escapeHtml(orderStatusLabel)}</span></p>
                <p style="margin:4px 0 0;font-size:14px;color:#4b5563;">Payment: ${escapeHtml(paymentMethodLabel)} (<span style="text-transform:capitalize;">${escapeHtml(paymentStatusLabel)}</span>)</p>
              </td>
            </tr>
          </table>

          <table style="width:100%;margin-top:28px;border-collapse:collapse;">
            <thead>
              <tr>
                <th style="padding:0 0 12px;border-bottom:2px solid #111827;text-align:left;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#6b7280;">Item</th>
                <th style="padding:0 8px 12px;border-bottom:2px solid #111827;text-align:right;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#6b7280;">Qty</th>
                <th style="padding:0 8px 12px;border-bottom:2px solid #111827;text-align:right;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#6b7280;">Price</th>
                <th style="padding:0 0 12px;border-bottom:2px solid #111827;text-align:right;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#6b7280;">Total</th>
              </tr>
            </thead>
            <tbody>${itemRows}</tbody>
          </table>

          <table style="width:100%;margin-top:20px;border-collapse:collapse;">
            <tr>
              <td style="width:50%;"></td>
              <td style="width:50%;">
                <table style="width:100%;border-collapse:collapse;font-size:14px;">
                  <tr>
                    <td style="padding:5px 0;color:#4b5563;">Subtotal</td>
                    <td style="padding:5px 0;text-align:right;color:#111827;">${escapeHtml(formatCurrency(subtotal, currency))}</td>
                  </tr>
                  ${discount > 0 ? `<tr><td style="padding:5px 0;color:#dc2626;">Discount</td><td style="padding:5px 0;text-align:right;color:#dc2626;">-${escapeHtml(formatCurrency(discount, currency))}</td></tr>` : ''}
                  <tr>
                    <td style="padding:5px 0;color:#4b5563;">Shipping</td>
                    <td style="padding:5px 0;text-align:right;color:#111827;">${shipping > 0 ? escapeHtml(formatCurrency(shipping, currency)) : 'Free'}</td>
                  </tr>
                  ${tax > 0 ? `<tr><td style="padding:5px 0;color:#4b5563;">Tax</td><td style="padding:5px 0;text-align:right;color:#111827;">${escapeHtml(formatCurrency(tax, currency))}</td></tr>` : ''}
                  <tr>
                    <td style="padding:12px 0 6px;border-top:1px solid #e5e7eb;color:#111827;font-size:17px;font-weight:700;">Grand Total</td>
                    <td style="padding:12px 0 6px;border-top:1px solid #e5e7eb;text-align:right;color:#111827;font-size:17px;font-weight:700;">${escapeHtml(formatCurrency(total, currency))}</td>
                  </tr>
                  ${
                    isCod
                      ? `
                        <tr>
                          <td style="padding:4px 0;color:#4b5563;">Advance Paid Online</td>
                          <td style="padding:4px 0;text-align:right;color:#059669;font-weight:600;">-${escapeHtml(formatCurrency(codAdvance, currency))}</td>
                        </tr>
                        <tr>
                          <td style="padding:4px 0;color:#111827;font-weight:700;">Pay on Delivery (COD)</td>
                          <td style="padding:4px 0;text-align:right;color:#111827;font-weight:700;">${escapeHtml(formatCurrency(codBalance, currency))}</td>
                        </tr>
                      `
                      : ''
                  }
                </table>
              </td>
            </tr>
          </table>

          ${
            shippingAddress.length > 0 || showBillingAddress
              ? `
                <table style="width:100%;margin-top:24px;border-collapse:collapse;">
                  <tr>
                    ${
                      shippingAddress.length > 0
                        ? `
                          <td style="vertical-align:top;${showBillingAddress ? 'width:50%;padding-right:10px;' : 'width:100%;'}">
                            <div style="padding:18px 20px;background:#f9fafb;border-radius:16px;border:1px solid #e5e7eb;">
                              <p style="margin:0 0 8px;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#6b7280;font-weight:700;">Shipping Address</p>
                              ${shippingAddress.map((line) => `<p style="margin:0 0 4px;font-size:14px;color:#374151;">${escapeHtml(line)}</p>`).join('')}
                            </div>
                          </td>
                        `
                        : ''
                    }
                    ${
                      showBillingAddress
                        ? `
                          <td style="vertical-align:top;width:50%;padding-left:10px;">
                            <div style="padding:18px 20px;background:#f9fafb;border-radius:16px;border:1px solid #e5e7eb;">
                              <p style="margin:0 0 8px;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#6b7280;font-weight:700;">Billing Address</p>
                              ${billingAddress.map((line) => `<p style="margin:0 0 4px;font-size:14px;color:#374151;">${escapeHtml(line)}</p>`).join('')}
                            </div>
                          </td>
                        `
                        : ''
                    }
                  </tr>
                </table>
              `
              : ''
          }

          ${
            order.notes?.trim()
              ? `
                <div style="margin-top:18px;padding:14px 18px;background:#fefce8;border-radius:12px;border:1px solid #fef08a;">
                  <p style="margin:0 0 4px;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#854d0e;font-weight:700;">Order Note</p>
                  <p style="margin:0;font-size:14px;color:#713f12;">${escapeHtml(order.notes.trim())}</p>
                </div>
              `
              : ''
          }

          <div style="margin-top:24px;padding:18px 20px;background:#111827;border-radius:18px;color:#f9fafb;">
            <p style="margin:0 0 6px;font-size:15px;font-weight:700;">&#127909; Please record an unboxing video</p>
            <p style="margin:0;color:#d1d5db;font-size:14px;line-height:1.6;">When your parcel arrives, record one continuous video from the sealed parcel (with the label visible) until the product is switched on. We need this video to approve any claim for transit damage, missing items or a wrong product. Send it within 48 hours of delivery.</p>
          </div>

          <div style="margin-top:28px;color:#6b7280;font-size:14px;line-height:1.7;">
            <p style="margin:0;">Thank you for shopping with ${escapeHtml(store.storeName)}.</p>
            ${orderUrl ? `<p style="margin:12px 0 0;"><a href="${orderUrl}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#111827;color:#ffffff;text-decoration:none;font-weight:700;">View Order Details</a></p>` : ''}
            <p style="margin:14px 0 0;">For help, reply to this email or contact ${escapeHtml(store.storeEmail || BRAND.email)}.</p>
          </div>
        </div>
      </div>
    </div>
  `;
}

function buildInvoiceText(order: OrderEmailRow, store: StoreMailContext, orderUrl: string | null) {
  const currency = order.currency || 'INR';
  const itemLines = (order.order_items || [])
    .map((item) => {
      const variantPart = item.variant_title?.trim() ? ` (${item.variant_title.trim()})` : '';
      const skuPart = item.sku?.trim() ? ` [SKU: ${item.sku.trim()}]` : '';
      return `- ${item.title || 'Item'}${variantPart}${skuPart} x${item.quantity} @ ${formatCurrency(Number(item.unit_price || 0), currency)} = ${formatCurrency(Number(item.total_price || 0), currency)}`;
    })
    .join('\n');

  const shippingAddress = formatAddress(order.shipping_address);
  const orderLabel = order.order_number ? `#${order.order_number}` : order.id;
  const subtotal = Number(order.subtotal || 0);
  const discount = Number(order.discount_total || 0);
  const shipping = Number(order.shipping_total || 0);
  const tax = Number(order.tax_total || 0);
  const total = Number(order.grand_total || 0);
  const codAdvance = Number(order.cod_advance_amount || 0);
  const codBalance = Number(order.cod_balance_amount || 0);
  const isCod = codAdvance > 0 || (order.payment_method || '').toUpperCase() === 'COD';

  return [
    `Thank you for shopping with ${store.storeName}.`,
    `Order Confirmation & Invoice: Order ${orderLabel}`,
    `Date: ${formatOrderDate(order.created_at)}`,
    `Status: ${order.status || 'processing'}`,
    `Payment: ${isCod ? 'Cash on Delivery (Advance Paid)' : order.payment_method || 'Online Payment'}`,
    '',
    'Customer Details:',
    `Name: ${order.guest_name || 'Customer'}`,
    `Email: ${order.guest_email || '-'}`,
    `Phone: ${order.guest_phone || '-'}`,
    '',
    'Items:',
    itemLines,
    '',
    `Subtotal: ${formatCurrency(subtotal, currency)}`,
    discount > 0 ? `Discount: -${formatCurrency(discount, currency)}` : '',
    `Shipping: ${shipping > 0 ? formatCurrency(shipping, currency) : 'Free'}`,
    tax > 0 ? `Tax: ${formatCurrency(tax, currency)}` : '',
    `Grand Total: ${formatCurrency(total, currency)}`,
    isCod
      ? `Cash on Delivery: advance paid ${formatCurrency(codAdvance, currency)}, pay ${formatCurrency(codBalance, currency)} on delivery.`
      : '',
    '',
    shippingAddress.length > 0 ? `Shipping Address:\n${shippingAddress.join('\n')}` : '',
    order.notes?.trim() ? `\nOrder Note: ${order.notes.trim()}` : '',
    '',
    'Please record an unboxing video when you open the parcel. We need it to approve any damage, missing-item or wrong-item claim (send it within 48 hours of delivery).',
    orderUrl ? `View order: ${orderUrl}` : '',
    `Need help? Contact ${store.storeEmail || BRAND.email}.`,
  ]
    .filter(Boolean)
    .join('\n');
}

export async function sendOrderInvoiceEmail(orderId: string) {
  const order = await getOrderForEmail(orderId);
  if (!order?.guest_email) {
    return { sent: false as const, reason: 'missing-recipient' };
  }

  const store = await getStoreMailContext();
  const siteUrl = getSiteUrl();
  const orderUrl = siteUrl ? `${siteUrl.replace(/\/$/, '')}/orders?orderId=${order.id}&status=paid` : null;
  const orderLabel = order.order_number ? `#${order.order_number}` : `Order ${order.id.slice(0, 8)}`;

  return sendResendEmail({
    to: order.guest_email,
    subject: `Order Confirmed: Invoice for ${orderLabel} - ${store.storeName}`,
    html: buildInvoiceHtml(order, store, orderUrl),
    text: buildInvoiceText(order, store, orderUrl),
    storeName: store.storeName,
    replyTo: store.storeEmail || BRAND.email,
  });
}

export async function sendStoreOwnerNotificationEmail(orderId: string) {
  const order = await getOrderForEmail(orderId);
  if (!order) {
    return { sent: false as const, reason: 'order-not-found' };
  }

  const store = await getStoreMailContext();
  const siteUrl = getSiteUrl();
  const orderUrl = siteUrl ? `${siteUrl.replace(/\/$/, '')}/orders?orderId=${order.id}&status=paid` : null;
  const orderLabel = order.order_number ? `#${order.order_number}` : `Order ${order.id.slice(0, 8)}`;
  const ownerEmail = process.env.STORE_OWNER_EMAIL || store.storeEmail || BRAND.email;

  const currency = order.currency || 'INR';
  const totalFormatted = formatCurrency(Number(order.grand_total || 0), currency);
  const customerName = order.guest_name || 'Customer';
  const codBalance = Number(order.cod_balance_amount || 0);
  const codTag =
    Number(order.cod_advance_amount || 0) > 0 ? ` [COD: collect ${formatCurrency(codBalance, currency)}]` : '';

  return sendResendEmail({
    to: ownerEmail,
    subject: `[${store.storeName}]${codTag} Order ${orderLabel} placed by ${customerName} (${totalFormatted})`,
    html:
      `<div style="font-family:Arial,sans-serif;padding:20px;text-align:center;"><h2>New Order: ${escapeHtml(orderLabel)} for ${escapeHtml(totalFormatted)}</h2></div>` +
      buildInvoiceHtml(order, store, orderUrl),
    text: `New Order: ${orderLabel} for ${totalFormatted}\n\n` + buildInvoiceText(order, store, orderUrl),
    storeName: store.storeName,
    replyTo: order.guest_email || undefined,
  });
}
