import { BRAND } from '@/lib/brand';

export type ResendConfig = {
  apiKey: string;
  fromEmail: string;
};

export function getResendConfig(overrides?: { fromEnvKeys?: string[] }): ResendConfig | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const envKeys = overrides?.fromEnvKeys || [
    'ORDER_EMAIL_FROM',
    'CUSTOMER_EMAIL_FROM',
    'RESEND_FROM_EMAIL',
  ];

  let fromEmail: string | null = null;
  for (const key of envKeys) {
    const val = process.env[key]?.trim();
    if (val) {
      fromEmail = val;
      break;
    }
  }

  if (!apiKey || !fromEmail) {
    return null;
  }

  return { apiKey, fromEmail };
}

/**
 * Formats an RFC 5322 From header without double-wrapping values that already
 * include a display name (e.g. `gadget.ivo <orders@gadgetivo.co.in>`).
 */
export function formatResendFromHeader(storeName: string, fromEmail: string): string {
  const trimmed = fromEmail.trim().replace(/^"(.*)"$/, '$1').trim();
  if (trimmed.includes('<') && trimmed.includes('>')) {
    return trimmed;
  }
  const cleanName = (storeName || BRAND.name).replace(/[<>"]/g, '').trim();
  return `${cleanName} <${trimmed}>`;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export type SendResendEmailResult =
  | { sent: true; deliveryId: string | null }
  | { sent: false; reason: 'missing-config' };

export async function sendResendEmail({
  to,
  subject,
  html,
  text,
  storeName,
  replyTo,
  fromEnvKeys,
}: {
  to: string;
  subject: string;
  html: string;
  text: string;
  storeName: string;
  replyTo?: string | null;
  fromEnvKeys?: string[];
}): Promise<SendResendEmailResult> {
  const config = getResendConfig({ fromEnvKeys });
  if (!config) {
    console.warn('Resend email skipped: missing RESEND_API_KEY or RESEND_FROM_EMAIL.');
    return { sent: false, reason: 'missing-config' };
  }

  const from = formatResendFromHeader(storeName, config.fromEmail);

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      ...(replyTo ? { reply_to: replyTo } : {}),
      subject,
      html,
      text,
    }),
  });

  const result = (await response.json().catch(() => ({}))) as {
    id?: string;
    message?: string;
    name?: string;
  };

  if (!response.ok) {
    throw new Error(result.message || `Resend email send failed (${response.status}).`);
  }

  return {
    sent: true,
    deliveryId: result.id || null,
  };
}
