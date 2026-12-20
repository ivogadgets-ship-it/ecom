import { createClient } from '@supabase/supabase-js';
import { BRAND } from '@/lib/brand';
import { escapeHtml, sendResendEmail } from '@/lib/server/resend';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function getStoreMailContext() {
  const { data } = await supabaseAdmin
    .from('app_settings')
    .select('store_name, store_email')
    .single();

  return {
    storeName: data?.store_name || BRAND.name,
    storeEmail: data?.store_email || BRAND.email,
  };
}

function buildOtpHtml({
  storeName,
  storeEmail,
  otp,
}: {
  storeName: string;
  storeEmail: string;
  otp: string;
}) {
  return `
    <div style="background:#f7f4ef;padding:40px 16px;font-family:Arial,sans-serif;color:#1f2937;">
      <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:24px;overflow:hidden;">
        <div style="background:#111827;padding:24px 32px;color:#f9fafb;text-align:center;">
          <div style="font-size:12px;letter-spacing:3px;text-transform:uppercase;opacity:0.85;">${escapeHtml(storeName)}</div>
          <h1 style="margin:10px 0 0;font-size:24px;line-height:1.25;">Your Verification Code</h1>
        </div>
        <div style="padding:32px;text-align:center;">
          <p style="margin:0;font-size:15px;line-height:1.6;color:#4b5563;">
            Use the one-time code below to sign in or create your ${escapeHtml(storeName)} account.
          </p>
          <div style="margin:28px auto;display:inline-block;padding:16px 32px;border-radius:16px;background:#f3f4f6;border:1px solid #e5e7eb;">
            <span style="font-size:32px;font-weight:700;letter-spacing:8px;color:#111827;font-family:'Courier New',monospace;">${escapeHtml(otp)}</span>
          </div>
          <p style="margin:0;font-size:13px;line-height:1.6;color:#6b7280;">
            This code will expire shortly. For your security, do not share it with anyone.
          </p>
          <p style="margin:20px 0 0;font-size:12px;line-height:1.6;color:#9ca3af;">
            If you did not request this code, you can safely ignore this email.<br/>
            Need help? Contact ${escapeHtml(storeEmail)}.
          </p>
        </div>
      </div>
    </div>
  `;
}

function buildOtpText({
  storeName,
  storeEmail,
  otp,
}: {
  storeName: string;
  storeEmail: string;
  otp: string;
}) {
  return [
    `Your ${storeName} verification code is: ${otp}`,
    '',
    `Use this code to sign in or create your ${storeName} account.`,
    'This code will expire shortly. Do not share it with anyone.',
    '',
    `If you did not request this code, you can safely ignore this email.`,
    `Need help? Contact ${storeEmail}.`,
  ].join('\n');
}

export async function sendAuthOtpEmail({
  to,
  otp,
}: {
  to: string;
  otp: string;
}) {
  const store = await getStoreMailContext();

  return sendResendEmail({
    to,
    subject: `${otp} is your ${store.storeName} login code`,
    html: buildOtpHtml({
      storeName: store.storeName,
      storeEmail: store.storeEmail,
      otp,
    }),
    text: buildOtpText({
      storeName: store.storeName,
      storeEmail: store.storeEmail,
      otp,
    }),
    storeName: store.storeName,
    replyTo: store.storeEmail,
    fromEnvKeys: ['AUTH_EMAIL_FROM', 'CUSTOMER_EMAIL_FROM', 'RESEND_FROM_EMAIL'],
  });
}
