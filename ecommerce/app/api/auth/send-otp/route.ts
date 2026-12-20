import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendAuthOtpEmail } from '@/lib/server/auth-email';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTP_COOLDOWN_MS = 30_000;
const recentOtpRequests = new Map<string, number>();

function cleanupExpiredCooldowns(now: number) {
  if (recentOtpRequests.size < 500) return;
  for (const [key, ts] of recentOtpRequests.entries()) {
    if (now - ts > OTP_COOLDOWN_MS) {
      recentOtpRequests.delete(key);
    }
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as { email?: unknown } | null;
    const rawEmail = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';

    if (!rawEmail || !EMAIL_PATTERN.test(rawEmail)) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    const now = Date.now();
    cleanupExpiredCooldowns(now);
    const lastSentAt = recentOtpRequests.get(rawEmail);
    if (lastSentAt && now - lastSentAt < OTP_COOLDOWN_MS) {
      const waitSeconds = Math.ceil((OTP_COOLDOWN_MS - (now - lastSentAt)) / 1000);
      return NextResponse.json(
        { error: `Please wait ${waitSeconds}s before requesting another code.` },
        { status: 429 }
      );
    }

    // generateLink with type 'magiclink' works for both existing users (login)
    // and new users (signup) without sending Supabase's built-in email.
    const { data, error } = await supabaseAdmin.auth.admin.generateLink({
      type: 'magiclink',
      email: rawEmail,
    });

    if (error) {
      console.error('Failed to generate auth OTP link', error);
      return NextResponse.json(
        { error: error.message || 'Could not generate verification code.' },
        { status: 500 }
      );
    }

    const otp = data?.properties?.email_otp;
    if (!otp) {
      console.error('Supabase generateLink did not return email_otp');
      return NextResponse.json(
        { error: 'Could not generate verification code.' },
        { status: 500 }
      );
    }

    const mailResult = await sendAuthOtpEmail({
      to: rawEmail,
      otp,
    });

    if (!mailResult.sent) {
      return NextResponse.json(
        { error: 'Email service is not configured. Please try again later.' },
        { status: 503 }
      );
    }

    recentOtpRequests.set(rawEmail, now);

    return NextResponse.json({
      success: true,
      otpLength: otp.length,
    });
  } catch (err: unknown) {
    console.error('Send OTP error', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to send login code.' },
      { status: 500 }
    );
  }
}
