'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getCustomerProfileState, saveCustomerProfile } from '@/lib/api/customer';
import { useUserStore } from '@/store/userStore';
import { useCartStore } from '@/store/cartStore';
import type { User } from '@supabase/supabase-js';
import { X } from 'lucide-react';

export function AuthModal() {
  const { authModalOpen, setAuthModalOpen, setUser, setSession, user } = useUserStore();
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpLength, setOtpLength] = useState(6);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [step, setStep] = useState<'email' | 'otp' | 'profile'>('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifiedUser, setVerifiedUser] = useState<User | null>(null);
  
  const router = useRouter();
  const searchParams = useSearchParams();
  const { syncCart } = useCartStore();
  const redirectPath = searchParams?.get('redirect') || '/profile';

  // Automatically close modal if user opens it but is already fully authenticated
  useEffect(() => {
    if (user && authModalOpen && step === 'email') {
      setAuthModalOpen(false);
    }
  }, [user, authModalOpen, setAuthModalOpen, step]);

  if (!authModalOpen) return null;

  const handleClose = () => {
    setAuthModalOpen(false);
    // Reset state on close
    setTimeout(() => {
      setEmail('');
      setOtp('');
      setStep('email');
      setError(null);
    }, 300);
  };

  const completeSignIn = async (verifiedUser: User, shouldSyncCart = true) => {
    const profile = await getCustomerProfileState(verifiedUser);

    if (profile.needsOnboarding) {
      setVerifiedUser(verifiedUser);
      setFullName(profile.fullName);
      setPhone(profile.phone);
      setStep('profile');
      return;
    }

    if (shouldSyncCart) {
      await syncCart(verifiedUser);
    }

    handleClose();
    if (redirectPath === '/profile') {
      router.push(redirectPath);
    } else {
      router.refresh(); // just refresh the page they are on if they were just browsing
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const result = (await response.json().catch(() => ({}))) as {
        error?: string;
        otpLength?: number;
      };

      if (!response.ok) {
        throw new Error(result.error || 'Failed to send login code.');
      }

      if (typeof result.otpLength === 'number' && result.otpLength >= 4) {
        setOtpLength(result.otpLength);
      }

      setOtp('');
      setStep('otp');
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to send login code.';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: otp,
        type: 'email',
      });
      
      if (error) throw error;
      
      setUser(data.user);
      setSession(data.session);
      
      if (data.user) {
        await completeSignIn(data.user);
      }
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Invalid OTP.';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteProfile = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!verifiedUser) {
      setError('Please verify your email again.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await saveCustomerProfile(verifiedUser, { fullName, phone });
      await completeSignIn(verifiedUser);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to save your profile.';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 backdrop-blur-sm animate-in fade-in px-4">
      <div className="w-full max-w-md rounded-2xl bg-surface border border-line/50 flex flex-col animate-in zoom-in-95 duration-200 relative shadow-2xl p-8 md:p-10">

        <button
          type="button"
          aria-label="Close sign in dialog"
          onClick={handleClose}
          className="absolute top-5 right-5 p-2 text-ink-soft hover:text-accent hover:bg-surface-2/60 transition-colors rounded-full"
        >
          <X className="w-5 h-5" />
        </button>

        <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.22em] text-accent mb-1.5">
          gadget.ivo Account
        </span>
        <h2 className="text-3xl font-heading font-normal mb-2 tracking-wide text-ink">Welcome Back</h2>
        <p className="text-xs sm:text-sm font-sans text-ink-soft mb-7 leading-relaxed">
          {step === 'email'
            ? 'Enter your email to sign in or create an account.'
            : step === 'otp'
              ? `Enter the ${otpLength}-digit code sent to ${email}`
              : 'Finish your account setup with your full name and phone number.'}
        </p>

        {error && (
          <div className="rounded-xl notice-banner-error border px-4 py-3 mb-6 text-xs font-sans">
            {error}
          </div>
        )}

        {step === 'email' ? (
          <form onSubmit={handleSendOtp} className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-[11px] uppercase tracking-[0.18em] font-semibold text-accent-strong font-sans">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                autoComplete="email"
                required
                className="w-full bg-card border border-line/60 rounded-xl px-4 py-3 outline-none focus:border-accent transition-colors text-sm font-sans text-ink placeholder:text-ink-muted"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !email.trim()}
              className="w-full rounded-full bg-accent hover:bg-accent-strong text-surface py-3.5 text-xs font-sans font-semibold tracking-[0.16em] uppercase transition-all duration-300 shadow-sm disabled:opacity-50"
            >
              {loading ? 'Sending...' : 'Send Login Code'}
            </button>
          </form>
        ) : step === 'otp' ? (
          <form onSubmit={handleVerifyOtp} className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-[11px] uppercase tracking-[0.18em] font-semibold text-accent-strong font-sans">Verification Code</label>
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder={'0'.repeat(otpLength)}
                maxLength={otpLength}
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                className="w-full bg-card border border-line/60 rounded-xl px-4 py-3 outline-none focus:border-accent transition-colors text-2xl font-sans tracking-[0.35em] text-center text-ink placeholder:text-ink-muted"
              />
            </div>
            <button
              type="submit"
              disabled={loading || otp.length < otpLength}
              className="w-full rounded-full bg-accent hover:bg-accent-strong text-surface py-3.5 text-xs font-sans font-semibold tracking-[0.16em] uppercase transition-all duration-300 shadow-sm disabled:opacity-50"
            >
              {loading ? 'Verifying...' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => setStep('email')}
              className="w-full text-ink-soft hover:text-ink text-xs font-sans transition-colors py-1"
            >
              Back to email entry
            </button>
          </form>
        ) : (
          <form onSubmit={handleCompleteProfile} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[11px] uppercase tracking-[0.18em] font-semibold text-accent-strong font-sans">Verified Email</label>
              <input
                type="email"
                value={email}
                disabled
                className="w-full bg-surface-2/50 border border-line/45 rounded-xl px-4 py-2.5 text-sm font-sans text-ink-soft"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] uppercase tracking-[0.18em] font-semibold text-accent-strong font-sans">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                autoComplete="name"
                required
                className="w-full bg-card border border-line/60 rounded-xl px-4 py-3 outline-none focus:border-accent transition-colors text-sm font-sans text-ink placeholder:text-ink-muted"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] uppercase tracking-[0.18em] font-semibold text-accent-strong font-sans">Phone Number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                autoComplete="tel"
                required
                className="w-full bg-card border border-line/60 rounded-xl px-4 py-3 outline-none focus:border-accent transition-colors text-sm font-sans text-ink placeholder:text-ink-muted"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !fullName.trim() || !phone.trim()}
              className="w-full rounded-full bg-accent hover:bg-accent-strong text-surface py-3.5 text-xs font-sans font-semibold tracking-[0.16em] uppercase transition-all duration-300 shadow-sm disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Continue'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
