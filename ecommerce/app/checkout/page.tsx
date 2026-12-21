'use client';

import { useCartStore, type CartItem } from '@/store/cartStore';
import { useUserStore } from '@/store/userStore';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import Script from 'next/script';
import { ArrowLeft, Banknote, ChevronDown, CreditCard, Loader2, Lock, ShieldCheck, ShoppingBag, Tag, Truck, X } from 'lucide-react';
import { AddressModal } from '@/components/modals/AddressModal';
import { CouponModal } from '@/components/modals/CouponModal';
import { NoticeBanner } from '@/components/ui/NoticeBanner';
import { ImagePlaceholder, resolveDisplayImage } from '@/components/ui/ImagePlaceholder';
import { createCustomerAddress, getCustomerAddresses, updateCustomerAddress } from '@/lib/api/customer-addresses';
import type { CustomerAddress, CustomerAddressInput } from '@/lib/customer-addresses';
import { splitAddressFullName } from '@/lib/customer-addresses';
import { getCustomerProfileState } from '@/lib/api/customer';
import { INDIA_STATES } from '@/lib/india-states';
import {
  calculateShippingCharge,
  DEFAULT_SHIPPING_SETTINGS,
  normalizeShippingSettings,
  type ShippingSettings,
} from '@/lib/shipping';
import { supabase } from '@/lib/supabase';
import { getCodSplit, type PaymentMode } from '@/lib/cod';

const SAVED_INFO_KEY = 'll-checkout-info';
const CHECKOUT_TOKEN_KEY = 'll-checkout-token';
const DRAFT_SAVE_DELAY_MS = 1200;

interface CheckoutResponse {
  error?: string;
  orderId: string;
  paymentRequestToken?: string | null;
  razorpayOrderId?: string | null;
  amount: number;
  paymentMode?: 'prepaid' | 'cod';
  codAdvance?: number;
  codBalance?: number;
  razorpayKeyId: string | null;
}

interface VerifyPaymentResponse {
  error?: string;
  success?: boolean;
}

interface CheckoutStatusResponse {
  error?: string;
  success?: boolean;
}

interface CheckoutConfigResponse {
  paymentsEnabled?: boolean;
  shippingSettings?: Partial<ShippingSettings> | null;
}

interface CouponCheckResponse {
  error?: string;
  code?: string;
  amount?: number;
}

interface RecoveredSessionResponse {
  error?: string;
  session?: {
    token: string;
    email: string;
    phone: string;
    address: {
      firstName: string;
      lastName: string;
      addressLine: string;
      apartment: string;
      city: string;
      state: string;
      pincode: string;
    };
    items: CartItem[];
    couponCode: string | null;
  };
}

type CheckoutNotice = {
  text: string;
  tone: 'error' | 'success' | 'info';
};

type PaymentStage = 'idle' | 'creating_session' | 'awaiting_payment' | 'verifying';

const RAZORPAY_SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

function getRazorpayThemeColor() {
  if (typeof window === 'undefined') return '#0f2942';
  const cssAccent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  return /^#[0-9a-f]{3,8}$/i.test(cssAccent) ? cssAccent : '#0f2942';
}

function ensureRazorpaySdk(timeoutMs = 8000): Promise<RazorpayConstructor> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Payment window is unavailable.'));
  }

  const existing = (window as Window & { Razorpay?: RazorpayConstructor }).Razorpay;
  if (existing) return Promise.resolve(existing);

  return new Promise((resolve, reject) => {
    const start = Date.now();
    let scriptEl = document.querySelector<HTMLScriptElement>(`script[src="${RAZORPAY_SCRIPT_SRC}"]`);

    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.src = RAZORPAY_SCRIPT_SRC;
      scriptEl.async = true;
      document.body.appendChild(scriptEl);
    }

    const timer = window.setInterval(() => {
      const ctor = (window as Window & { Razorpay?: RazorpayConstructor }).Razorpay;
      if (ctor) {
        window.clearInterval(timer);
        resolve(ctor);
        return;
      }
      if (Date.now() - start > timeoutMs) {
        window.clearInterval(timer);
        reject(new Error('Payment gateway took too long to load. Please check your connection and try again.'));
      }
    }, 80);
  });
}

interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayFailureResponse {
  error?: {
    code?: string;
    description?: string;
    metadata?: {
      order_id?: string;
      payment_id?: string;
    };
  };
}

interface RazorpayCheckoutOptions {
  key: string | null;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (response: RazorpaySuccessResponse) => void | Promise<void>;
  prefill: {
    name: string;
    email: string;
    contact: string;
  };
  theme: {
    color: string;
  };
  modal?: {
    ondismiss: () => void;
  };
}

type RazorpayInstance = {
  open: () => void;
  on: (event: 'payment.failed', handler: (response: RazorpayFailureResponse) => void | Promise<void>) => void;
};

type RazorpayConstructor = new (options: RazorpayCheckoutOptions) => RazorpayInstance;

type CheckoutForm = {
  email: string;
  phone: string;
  firstName: string;
  lastName: string;
  address: string;
  apartment: string;
  city: string;
  state: string;
  pincode: string;
};

type FieldName = keyof CheckoutForm;

const EMPTY_FORM: CheckoutForm = {
  email: '',
  phone: '',
  firstName: '',
  lastName: '',
  address: '',
  apartment: '',
  city: '',
  state: '',
  pincode: '',
};

// Order in which fields appear on the page, used to focus the first invalid one.
const FIELD_ORDER: FieldName[] = ['email', 'firstName', 'lastName', 'address', 'city', 'state', 'pincode', 'phone'];

const INPUT_CLASS =
  'w-full rounded-xl border bg-card px-4 py-3 text-ink outline-none transition-colors placeholder:text-ink-muted focus:border-accent';

const moneyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function formatMoney(value: number) {
  return moneyFormatter.format(value);
}

function normalizeFullName(value: string) {
  return value.trim().replace(/\s+/g, ' ');
}

function hasMultipleNameParts(value: string) {
  return normalizeFullName(value).split(' ').filter(Boolean).length > 1;
}

function getEffectiveAddressName(addressFullName: string, profileFullName: string) {
  const normalizedAddressName = normalizeFullName(addressFullName);
  const normalizedProfileName = normalizeFullName(profileFullName);

  if (normalizedAddressName && (hasMultipleNameParts(normalizedAddressName) || !hasMultipleNameParts(normalizedProfileName))) {
    return normalizedAddressName;
  }

  return normalizedProfileName || normalizedAddressName;
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

function getPhoneDigits(value: string) {
  let digits = value.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits;
}

function isValidPhone(value: string) {
  return getPhoneDigits(value).length === 10;
}

function validateForm(form: CheckoutForm) {
  const errors: Partial<Record<FieldName, string>> = {};

  if (!form.email.trim()) errors.email = 'Enter your email';
  else if (!isValidEmail(form.email)) errors.email = 'Enter a valid email';

  if (!form.firstName.trim()) errors.firstName = 'Enter your full name';
  if (!form.address.trim()) errors.address = 'Enter an address';
  if (!form.city.trim()) errors.city = 'Enter a city';
  if (!form.state.trim()) errors.state = 'Select a state';

  if (!form.pincode.trim()) errors.pincode = 'Enter a PIN code';
  else if (!/^\d{6}$/.test(form.pincode.trim())) errors.pincode = 'Enter a 6-digit PIN code';

  if (!form.phone.trim()) errors.phone = 'Enter a phone number';
  else if (!isValidPhone(form.phone)) errors.phone = 'Enter a 10-digit phone number';

  return errors;
}

function readStorage(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable (private mode); checkout still works without it.
  }
}

export default function CheckoutPage() {
  const { items, total, clearCart, addItem } = useCartStore();
  const { user, setAuthModalOpen } = useUserStore();
  const router = useRouter();

  // The cart lives in localStorage, so wait for the browser before rendering it.
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [paymentsEnabled, setPaymentsEnabled] = useState(false);
  const [checkoutConfigLoaded, setCheckoutConfigLoaded] = useState(false);
  const [checkoutNotice, setCheckoutNotice] = useState<CheckoutNotice | null>(null);
  const [shippingSettings, setShippingSettings] = useState<ShippingSettings>(DEFAULT_SHIPPING_SETTINGS);

  const [isCouponModalOpen, setCouponModalOpen] = useState(false);
  const [appliedDiscount, setAppliedDiscount] = useState<{ amount: number; code: string } | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [pincodeLookingUp, setPincodeLookingUp] = useState(false);

  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([]);
  const [savedAddressesLoading, setSavedAddressesLoading] = useState(false);
  const [savedAddressesError, setSavedAddressesError] = useState<string | null>(null);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<CustomerAddress | null>(null);
  const [addressSaving, setAddressSaving] = useState(false);
  const [addressModalError, setAddressModalError] = useState<string | null>(null);
  const [profileFullName, setProfileFullName] = useState('');

  const [formData, setFormData] = useState<CheckoutForm>({ ...EMPTY_FORM, email: user?.email || '' });
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saveInfo, setSaveInfo] = useState(true);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('prepaid');
  const [paymentStage, setPaymentStage] = useState<PaymentStage>('idle');

  // Auto-fill city & state when a 6-digit Indian PIN code is entered.
  useEffect(() => {
    const pin = formData.pincode.trim();
    if (!/^\d{6}$/.test(pin)) return;

    let cancelled = false;
    setPincodeLookingUp(true);

    fetch(`https://api.postalpincode.in/pincode/${pin}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Array<{ Status?: string; PostOffice?: Array<{ District?: string; State?: string }> }> | null) => {
        if (cancelled || !Array.isArray(data) || data[0]?.Status !== 'Success') return;
        const office = data[0]?.PostOffice?.[0];
        if (!office) return;
        const matchedState = INDIA_STATES.find(
          (s) => s.toLowerCase() === (office.State || '').trim().toLowerCase()
        );
        setFormData((prev) => {
          if (prev.pincode.trim() !== pin) return prev;
          return {
            ...prev,
            city: prev.city.trim() ? prev.city : (office.District || prev.city),
            state: prev.state.trim() ? prev.state : (matchedState || prev.state),
          };
        });
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setPincodeLookingUp(false);
      });

    return () => {
      cancelled = true;
    };
  }, [formData.pincode]);

  const checkoutTokenRef = useRef<string | null>(null);
  // True once details were restored from a recovery link or a previous visit,
  // so the default saved address does not overwrite them.
  const prefilledRef = useRef(false);

  const errors = useMemo(() => validateForm(formData), [formData]);
  const isFormValid = Object.keys(errors).length === 0;
  const fieldError = (name: FieldName) => ((submitted || touched[name]) ? errors[name] : undefined);

  const setField = (name: FieldName, value: string) => {
    setFormData((current) => ({ ...current, [name]: value }));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setField(e.target.name as FieldName, e.target.value);
    if (e.target.name !== 'email' && e.target.name !== 'phone') {
      setSelectedAddressId(null);
    }
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) => {
    setTouched((current) => ({ ...current, [e.target.name]: true }));
  };

  const fieldProps = (name: FieldName) => ({
    name,
    value: formData[name],
    onChange: handleChange,
    onBlur: handleBlur,
    'aria-invalid': Boolean(fieldError(name)),
    className: `${INPUT_CLASS} ${fieldError(name) ? 'border-red-600' : 'border-line/55'}`,
  });

  const renderFieldError = (name: FieldName) =>
    fieldError(name) ? <p className="mt-1.5 text-xs text-red-400">{fieldError(name)}</p> : null;

  const applyAddressToForm = useCallback((address: CustomerAddress) => {
    const effectiveFullName = getEffectiveAddressName(address.fullName, profileFullName);
    const { firstName, lastName } = splitAddressFullName(effectiveFullName);

    setSelectedAddressId(address.id);
    setFormData((current) => ({
      ...current,
      email: user?.email || current.email,
      phone: address.phone || current.phone,
      firstName,
      lastName,
      address: address.addressLine,
      apartment: address.apartment || '',
      city: address.city,
      state: address.state,
      pincode: address.pincode,
    }));
  }, [profileFullName, user?.email]);

  // Restore a recovery link (/checkout?recover=<token>) or details saved on a previous visit.
  useEffect(() => {
    let cancelled = false;

    async function restore() {
      const recoverToken = new URLSearchParams(window.location.search).get('recover');

      if (recoverToken) {
        try {
          const response = await fetch(`/api/checkout/session?token=${encodeURIComponent(recoverToken)}`, { cache: 'no-store' });
          const payload = await response.json() as RecoveredSessionResponse;
          if (cancelled) return;

          if (!response.ok || !payload.session) {
            setCheckoutNotice({ tone: 'error', text: payload.error || 'This checkout link is no longer available.' });
          } else {
            const session = payload.session;
            prefilledRef.current = true;
            checkoutTokenRef.current = session.token;
            writeStorage(CHECKOUT_TOKEN_KEY, session.token);

            clearCart();
            session.items.forEach((item) => addItem(item));

            setFormData({
              email: session.email,
              phone: session.phone,
              firstName: session.address.firstName,
              lastName: session.address.lastName,
              address: session.address.addressLine,
              apartment: session.address.apartment,
              city: session.address.city,
              state: session.address.state,
              pincode: session.address.pincode,
            });
            if (session.couponCode) setCouponInput(session.couponCode);

            setCheckoutNotice(
              session.items.length > 0
                ? { tone: 'success', text: 'Welcome back! We saved your cart and details so you can finish your order.' }
                : { tone: 'info', text: 'The items from your saved checkout are no longer available.' }
            );
          }
        } catch (error) {
          console.error('Could not restore checkout', error);
        }

        window.history.replaceState(null, '', window.location.pathname);
      } else {
        checkoutTokenRef.current = readStorage(CHECKOUT_TOKEN_KEY);

        try {
          const saved = JSON.parse(readStorage(SAVED_INFO_KEY) || 'null') as Partial<CheckoutForm> | null;
          if (saved && typeof saved === 'object') {
            prefilledRef.current = true;
            setFormData((current) => {
              const next = { ...current };
              (Object.keys(EMPTY_FORM) as FieldName[]).forEach((key) => {
                if (!next[key] && typeof saved[key] === 'string') next[key] = saved[key] as string;
              });
              return next;
            });
          }
        } catch {
          // Ignore unreadable saved details.
        }
      }

      if (!cancelled) setReady(true);
    }

    void restore();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    async function loadCheckoutConfig() {
      try {
        const response = await fetch('/api/checkout/config', { cache: 'no-store' });
        const payload = await response.json() as CheckoutConfigResponse;
        setPaymentsEnabled(Boolean(payload.paymentsEnabled));
        setShippingSettings(normalizeShippingSettings(payload.shippingSettings));
      } catch (error) {
        console.error('Could not load checkout config', error);
        setPaymentsEnabled(false);
        setShippingSettings(DEFAULT_SHIPPING_SETTINGS);
      } finally {
        setCheckoutConfigLoaded(true);
      }
    }

    loadCheckoutConfig();
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const fbq = (window as Window & { fbq?: (event: string, action: string, params?: object) => void }).fbq;
      if (fbq) {
        fbq('track', 'InitiateCheckout', {
          content_ids: items.map(item => item.id),
          content_type: 'product',
          value: total,
          currency: 'INR',
          num_items: items.reduce((sum, item) => sum + item.quantity, 0)
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadAddressBook = async () => {
      if (!user) {
        setSavedAddresses([]);
        setSelectedAddressId(null);
        setSavedAddressesError(null);
        return;
      }

      setSavedAddressesLoading(true);
      setSavedAddressesError(null);

      try {
        const [profile, addresses] = await Promise.all([
          getCustomerProfileState(user),
          getCustomerAddresses(),
        ]);

        if (cancelled) return;

        setProfileFullName(profile.fullName);
        setFormData((current) => ({
          ...current,
          email: current.email || user.email || '',
          phone: current.phone || profile.phone,
          firstName: current.firstName || splitAddressFullName(profile.fullName).firstName,
          lastName: current.lastName || splitAddressFullName(profile.fullName).lastName,
        }));

        setSavedAddresses(addresses);

        const defaultAddress = addresses.find((address) => address.isDefault) || addresses[0];
        if (defaultAddress && !prefilledRef.current) {
          applyAddressToForm(defaultAddress);
        }
      } catch (err: unknown) {
        if (cancelled) return;

        const errorMsg = err instanceof Error ? err.message : 'Could not load saved addresses.';
        setSavedAddressesError(errorMsg);
      } finally {
        if (!cancelled) {
          setSavedAddressesLoading(false);
        }
      }
    };

    void loadAddressBook();

    return () => {
      cancelled = true;
    };
  }, [applyAddressToForm, user]);

  const routeToOrders = (
    orderId: string,
    status: 'pending' | 'failed' | 'paid',
    message?: string,
    extra?: Record<string, string>
  ) => {
    const params = new URLSearchParams({ orderId, status, ...extra });
    if (message) {
      params.set('message', message);
    }
    router.push(`/orders?${params.toString()}`);
  };

  const [dbFreeDelivery, setDbFreeDelivery] = useState(false);

  useEffect(() => {
    if (items.length === 0) return;

    let cancelled = false;

    // All orders ship free; skip legacy is_free_delivery column query that 400s if column is absent.
    if (!cancelled) {
      setDbFreeDelivery(true);
    }

    return () => {
      cancelled = true;
    };
  }, [items]);

  // Discount codes are always checked on the server so the preview matches what is charged.
  const applyCoupon = useCallback(async (rawCode: string, options?: { silent?: boolean }) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) return;

    setCouponLoading(true);
    setCouponError(null);

    try {
      const response = await fetch('/api/checkout/coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotal: useCartStore.getState().total }),
      });
      const payload = await response.json() as CouponCheckResponse;

      if (!response.ok || !payload.code || typeof payload.amount !== 'number') {
        setAppliedDiscount(null);
        if (!options?.silent) setCouponError(payload.error || 'This code is not valid.');
        return;
      }

      setAppliedDiscount({ code: payload.code, amount: payload.amount });
      setCouponInput('');
    } catch {
      if (!options?.silent) setCouponError('Could not check this code. Please try again.');
    } finally {
      setCouponLoading(false);
    }
  }, []);

  // Re-check the applied code whenever the cart value changes.
  const appliedCode = appliedDiscount?.code || null;
  const lastCheckedTotalRef = useRef<number | null>(null);
  useEffect(() => {
    if (!ready) return;
    const previousTotal = lastCheckedTotalRef.current;
    lastCheckedTotalRef.current = total;

    if (appliedCode && previousTotal !== null && previousTotal !== total && total > 0) {
      void applyCoupon(appliedCode, { silent: true });
    }
  }, [appliedCode, applyCoupon, ready, total]);

  // Save the checkout as the shopper types so it can be recovered if they leave.
  useEffect(() => {
    if (!ready || items.length === 0) return;
    if (!isValidEmail(formData.email) && !isValidPhone(formData.phone)) return;

    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch('/api/checkout/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token: checkoutTokenRef.current,
            userId: user?.id || null,
            email: isValidEmail(formData.email) ? formData.email : null,
            phone: isValidPhone(formData.phone) ? formData.phone : null,
            address: {
              firstName: formData.firstName,
              lastName: formData.lastName,
              addressLine: formData.address,
              apartment: formData.apartment,
              city: formData.city,
              state: formData.state,
              pincode: formData.pincode,
            },
            items,
            couponCode: appliedCode,
          }),
        });
        const payload = await response.json() as { token?: string | null };
        if (response.ok && payload.token) {
          checkoutTokenRef.current = payload.token;
          writeStorage(CHECKOUT_TOKEN_KEY, payload.token);
        }
      } catch {
        // Saving the draft is best-effort and must never interrupt checkout.
      }
    }, DRAFT_SAVE_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [appliedCode, formData, items, ready, user?.id]);

  const isPaymentUnavailable = checkoutConfigLoaded && !paymentsEnabled;
  const hasFreeDeliveryItem = items.some((item) => Boolean(item.is_free_delivery)) || dbFreeDelivery;
  const discountAmount = Math.min(appliedDiscount?.amount || 0, total);
  const shippingQuote = calculateShippingCharge({
    subtotal: total,
    discount: discountAmount,
    state: formData.state,
    settings: shippingSettings,
    hasFreeDeliveryItem,
  });
  const shippingCost = shippingQuote ?? 0;
  const shippingLabel =
    shippingQuote === null ? 'Enter state' : shippingQuote === 0 ? 'FREE' : formatMoney(shippingQuote);
  const orderTotal = Math.max(0, total - discountAmount + shippingCost);
  const codSplit = getCodSplit(orderTotal);
  const isCod = paymentMode === 'cod';
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const isPaymentBusy = loading || paymentStage !== 'idle';
  const payButtonLabel =
    paymentStage === 'creating_session'
      ? 'Preparing payment...'
      : paymentStage === 'awaiting_payment'
        ? 'Waiting for payment...'
        : paymentStage === 'verifying'
          ? 'Verifying payment...'
          : loading
            ? 'Processing...'
            : !checkoutConfigLoaded
              ? 'Checking payment...'
              : !paymentsEnabled
                ? 'Payments unavailable'
                : isCod
                  ? `Place COD Order · Pay ${formatMoney(codSplit.advance)} →`
                  : `Place Order · ${formatMoney(orderTotal)} →`;
  const isPayDisabled = isPaymentBusy || !checkoutConfigLoaded || !paymentsEnabled;

  const openAddAddressModal = () => {
    setEditingAddress(null);
    setAddressModalError(null);
    setIsAddressModalOpen(true);
  };

  const openEditAddressModal = (address: CustomerAddress) => {
    setEditingAddress({
      ...address,
      fullName: getEffectiveAddressName(address.fullName, profileFullName),
    });
    setAddressModalError(null);
    setIsAddressModalOpen(true);
  };

  const handleSaveAddress = async (input: CustomerAddressInput) => {
    setAddressSaving(true);
    setAddressModalError(null);

    try {
      const savedAddress = editingAddress
        ? await updateCustomerAddress(editingAddress.id, input)
        : await createCustomerAddress(input);

      setSavedAddresses((current) => {
        const withoutOld = current.filter((address) => address.id !== savedAddress.id);
        const next = [savedAddress, ...withoutOld];
        return savedAddress.isDefault
          ? next.map((address) => ({
              ...address,
              isDefault: address.id === savedAddress.id,
            }))
          : next;
      });

      applyAddressToForm(savedAddress);
      setIsAddressModalOpen(false);
      setEditingAddress(null);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Could not save address.';
      setAddressModalError(errorMsg);
    } finally {
      setAddressSaving(false);
    }
  };

  const focusFirstInvalidField = () => {
    const firstInvalid = FIELD_ORDER.find((name) => errors[name]);
    if (!firstInvalid) return;

    const element = document.querySelector<HTMLElement>(`[name="${firstInvalid}"]`);
    element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    element?.focus({ preventScroll: true });
  };

  const handleCheckout = async () => {
    setSubmitted(true);

    if (!isFormValid) {
      focusFirstInvalidField();
      return;
    }

    if (!paymentsEnabled) {
      setCheckoutNotice({
        tone: 'error',
        text: 'Online payments are temporarily unavailable. Please try again later.',
      });
      return;
    }

    writeStorage(SAVED_INFO_KEY, saveInfo ? JSON.stringify(formData) : null);

    setLoading(true);
    setPaymentStage('creating_session');
    setCheckoutNotice(null);
    let modalOpened = false;
    try {
      // Load the Razorpay SDK in parallel with creating the server-side order.
      const sdkPromise = ensureRazorpaySdk();
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: {
            userId: user?.id,
            guestEmail: formData.email.trim(),
            guestName: `${formData.firstName} ${formData.lastName}`.trim(),
            guestPhone: formData.phone.trim(),
            address: {
              firstName: formData.firstName.trim(),
              lastName: formData.lastName.trim(),
              addressLine: formData.address,
              apartment: formData.apartment,
              city: formData.city,
              state: formData.state,
              pincode: formData.pincode.trim()
            },
            shippingCharge: shippingCost,
            couponCode: appliedDiscount?.code,
            checkoutToken: checkoutTokenRef.current,
            paymentMode,
          },
          items,
          subtotal: total
        })
      });

      const resData = await response.json() as CheckoutResponse;
      if (!response.ok) {
         throw new Error(resData.error || 'Server processing failed');
      }

      if (!resData.razorpayOrderId) {
        throw new Error('Payment session could not be created.');
      }

      let checkoutTerminalStateHandled = false;

      const handleVerificationFailure = async (orderId: string, razorpayOrderId: string, message: string) => {
        if (checkoutTerminalStateHandled) return;
        checkoutTerminalStateHandled = true;

        try {
          const statusResponse = await fetch('/api/checkout/status', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              orderId,
              amount: resData.amount / 100,
              razorpayOrderId,
              status: 'failed',
              paymentRequestToken: resData.paymentRequestToken,
            }),
          });

          const statusData = await statusResponse.json() as CheckoutStatusResponse;
          if (!statusResponse.ok) {
            throw new Error(statusData.error || 'Could not update payment status.');
          }
        } catch (statusError) {
          console.error(statusError);
        }

        routeToOrders(orderId, 'failed', message);
      };

      const options: RazorpayCheckoutOptions = {
        key: resData.razorpayKeyId,
        amount: resData.amount,
        currency: "INR",
        name: "gadget.ivo",
        description: resData.paymentMode === 'cod' ? 'COD advance (balance payable on delivery)' : 'Order payment',
        order_id: resData.razorpayOrderId,
        handler: async function (paymentResponse) {
          setPaymentStage('verifying');
          setLoading(true);
          try {
            const verifyResponse = await fetch('/api/checkout/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                orderId: resData.orderId,
                amount: resData.amount / 100,
                razorpayOrderId: paymentResponse.razorpay_order_id,
                razorpayPaymentId: paymentResponse.razorpay_payment_id,
                razorpaySignature: paymentResponse.razorpay_signature,
              }),
            });

            const verifyData = await verifyResponse.json() as VerifyPaymentResponse;
            if (!verifyResponse.ok) {
              throw new Error(verifyData.error || 'Payment verification failed.');
            }

            // Track Purchase event before clearing the cart
            if (typeof window !== 'undefined') {
              const fbq = (window as Window & { fbq?: (event: string, action: string, params?: object) => void }).fbq;
              if (fbq) {
                fbq('track', 'Purchase', {
                  content_ids: items.map(item => item.id),
                  content_type: 'product',
                  value: orderTotal,
                  currency: 'INR',
                  num_items: items.reduce((sum, item) => sum + item.quantity, 0),
                  order_id: resData.orderId
                });
              }
            }

            checkoutTerminalStateHandled = true;
            checkoutTokenRef.current = null;
            writeStorage(CHECKOUT_TOKEN_KEY, null);
            clearCart();
            routeToOrders(
              resData.orderId,
              'paid',
              undefined,
              resData.paymentMode === 'cod' ? { cod: '1', balance: String(resData.codBalance ?? 0) } : undefined
            );
          } catch (verificationError) {
            console.error(verificationError);
            await handleVerificationFailure(
              resData.orderId,
              paymentResponse.razorpay_order_id,
              verificationError instanceof Error ? verificationError.message : 'Payment verification failed.'
            );
          }
        },
        prefill: {
          name: `${formData.firstName} ${formData.lastName}`.trim(),
          email: formData.email.trim(),
          contact: getPhoneDigits(formData.phone),
        },
        theme: {
          color: getRazorpayThemeColor(),
        },
        modal: {
          ondismiss: () => {
            if (checkoutTerminalStateHandled) return;
            checkoutTerminalStateHandled = true;
            setPaymentStage('idle');
            setLoading(false);
            routeToOrders(resData.orderId, 'pending');
          },
        }
      };
      const RazorpayCtor = await sdkPromise;
      const rzp = new RazorpayCtor(options);
      rzp.on('payment.failed', async (failureResponse) => {
        const failureMessage = failureResponse.error?.description || 'Payment failed.';
        const failureOrderId = failureResponse.error?.metadata?.order_id || resData.razorpayOrderId || '';
        setPaymentStage('idle');
        setLoading(false);
        await handleVerificationFailure(resData.orderId, failureOrderId, failureMessage);
      });
      modalOpened = true;
      setPaymentStage('awaiting_payment');
      rzp.open();
    } catch (err: unknown) {
      console.error(err);
      setPaymentStage('idle');
      setCheckoutNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Order failed. Please try again.',
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      if (!modalOpened) {
        setLoading(false);
      }
    }
  };

  if (!ready) {
    return (
      <main className="flex min-h-[70vh] w-full items-center justify-center bg-surface text-sm font-sans text-ink-soft">
        Loading checkout...
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="w-full bg-surface text-ink min-h-[70vh] flex flex-col items-center justify-center py-24 px-4 text-center">
        {checkoutNotice && (
          <div className="mb-8 w-full max-w-md text-left">
            <NoticeBanner tone={checkoutNotice.tone}>{checkoutNotice.text}</NoticeBanner>
          </div>
        )}
        <span className="text-accent uppercase tracking-[0.22em] text-xs font-sans font-semibold mb-2.5 block">
          Checkout
        </span>
        <h1 className="text-3xl sm:text-4xl font-heading tracking-tight text-ink mb-3">
          Your cart is empty
        </h1>
        <p className="text-xs sm:text-sm font-sans text-ink-soft max-w-sm mb-7 leading-relaxed">
          Please add items to your cart before proceeding to checkout.
        </p>
        <Link
          href="/products"
          className="rounded-full bg-accent hover:bg-accent-strong text-surface px-8 py-3.5 text-xs sm:text-[13px] font-sans font-semibold uppercase tracking-[0.16em] transition-colors shadow-sm"
        >
          Return to Shop
        </Link>
      </main>
    );
  }

  const orderSummary = (
    <div className="font-sans text-sm">
      <div className="max-h-[42vh] space-y-4 overflow-y-auto pr-1 pt-2">
        {items.map((item) => (
          <div key={`${item.id}-${item.variantId || 'default'}`} className="flex items-center gap-4">
            <div className="relative aspect-square h-16 w-16 shrink-0">
              <div className="relative h-full w-full overflow-hidden rounded-xl border border-line/45 bg-card">
                {item.image ? (
                  <Image src={resolveDisplayImage(item.image)} alt={item.name} fill sizes="64px" className="object-cover" />
                ) : (
                  <ImagePlaceholder className="h-full w-full" />
                )}
              </div>
              <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-strong px-1.5 text-[11px] font-semibold text-surface">
                {item.quantity}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <span className="line-clamp-2 block font-medium text-ink">{item.name}</span>
              {item.variantLabel && (
                <span className="mt-0.5 line-clamp-1 block text-xs text-ink-soft">{item.variantLabel}</span>
              )}
            </div>
            <span className="shrink-0 font-semibold text-ink tabular-nums">{formatMoney(item.price * item.quantity)}</span>
          </div>
        ))}
      </div>

      <div className="mt-6 border-t border-line/40 pt-5">
        {appliedDiscount ? (
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-badge/35 bg-badge/10 py-1.5 pl-3 pr-1.5 text-xs font-semibold uppercase tracking-wider text-badge">
              <Tag className="h-3.5 w-3.5" />
              {appliedDiscount.code}
              <button
                type="button"
                aria-label={`Remove discount code ${appliedDiscount.code}`}
                onClick={() => setAppliedDiscount(null)}
                className="rounded-full p-1 transition-colors hover:bg-badge/15"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
            <span className="text-xs font-semibold text-badge">You save {formatMoney(discountAmount)}</span>
          </div>
        ) : (
          <>
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void applyCoupon(couponInput);
              }}
            >
              <label htmlFor="discount-code" className="sr-only">Discount code</label>
              <input
                id="discount-code"
                value={couponInput}
                onChange={(event) => {
                  setCouponInput(event.target.value.toUpperCase());
                  setCouponError(null);
                }}
                placeholder="Discount code"
                autoComplete="off"
                className={`${INPUT_CLASS} min-w-0 flex-1 py-2.5 uppercase tracking-wider ${couponError ? 'border-red-600' : 'border-line/55'}`}
              />
              <button
                type="submit"
                disabled={!couponInput.trim() || couponLoading}
                className="shrink-0 rounded-full bg-accent px-5 text-xs font-semibold uppercase tracking-[0.12em] text-surface transition-colors hover:bg-accent-strong disabled:opacity-40"
              >
                {couponLoading ? '...' : 'Apply'}
              </button>
            </form>
            {couponError && <p className="mt-1.5 text-xs text-red-400">{couponError}</p>}
            <button
              type="button"
              onClick={() => setCouponModalOpen(true)}
              className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-accent underline underline-offset-4 transition-colors hover:text-accent-strong"
            >
              <Tag className="h-3.5 w-3.5" /> View available offers
            </button>
          </>
        )}
      </div>

      <div className="mt-5 space-y-2.5 border-t border-line/40 pt-5">
        <div className="flex justify-between text-ink-soft">
          <span>Subtotal · {itemCount} {itemCount === 1 ? 'item' : 'items'}</span>
          <span className="font-semibold text-ink tabular-nums">{formatMoney(total)}</span>
        </div>
        {appliedDiscount && (
          <div className="flex justify-between text-badge font-medium">
            <span>Discount</span>
            <span className="tabular-nums font-semibold">-{formatMoney(discountAmount)}</span>
          </div>
        )}
        <div className="flex justify-between text-ink-soft">
          <span>Shipping</span>
          <span className={shippingQuote === null ? 'text-ink-muted' : 'font-semibold text-ink'}>{shippingLabel}</span>
        </div>
        <div className="flex items-baseline justify-between border-t border-line/35 pt-3 text-ink">
          <span className="font-heading text-xl">Total</span>
          <span className="text-lg font-semibold text-accent-strong tabular-nums">
            <span className="mr-2 text-xs font-medium text-ink-muted">INR</span>
            {formatMoney(orderTotal)}
          </span>
        </div>
        {isCod && (
          <div className="mt-2 space-y-1.5 rounded-xl border border-line/45 bg-surface-2/45 px-3.5 py-3">
            <div className="flex justify-between text-ink">
              <span>Pay now (advance)</span>
              <span className="font-semibold tabular-nums">{formatMoney(codSplit.advance)}</span>
            </div>
            <div className="flex justify-between text-ink-soft">
              <span>Pay on delivery</span>
              <span className="tabular-nums">{formatMoney(codSplit.balance)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <main className="w-full bg-surface text-ink min-h-screen">
      {/* Mobile order summary, collapsed by default */}
      <div className="border-b border-line/45 bg-surface-2/60 lg:hidden">
        <button
          type="button"
          onClick={() => setSummaryOpen((open) => !open)}
          aria-expanded={summaryOpen}
          className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-4 font-sans text-sm"
        >
          <span className="flex items-center gap-2 font-medium text-ink">
            <ShoppingBag className="h-4 w-4 text-accent" strokeWidth={1.5} />
            {summaryOpen ? 'Hide' : 'Show'} order summary
            <ChevronDown className={`h-4 w-4 text-accent transition-transform ${summaryOpen ? 'rotate-180' : ''}`} />
          </span>
          <span className="text-base font-semibold text-accent-strong tabular-nums">{formatMoney(orderTotal)}</span>
        </button>
        {summaryOpen && <div className="mx-auto max-w-7xl px-4 pb-6">{orderSummary}</div>}
      </div>

      <div className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-10 pb-36 pt-6 md:py-10 lg:pb-16">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Link href="/cart" className="inline-flex items-center gap-2 text-xs font-sans font-semibold text-accent transition-colors hover:text-accent-strong">
            <ArrowLeft className="w-4 h-4" strokeWidth={1.75} /> Back to Cart
          </Link>
          {!user && (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="text-xs font-sans font-semibold text-accent underline underline-offset-4 transition-colors hover:text-accent-strong"
            >
              Already have an account? Log in
            </button>
          )}
        </div>

        <form
          noValidate
          className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8 font-sans text-sm"
          onSubmit={(event) => {
            event.preventDefault();
            void handleCheckout();
          }}
        >
          {/* Left Card: Customer & Delivery Details */}
          <div className="lg:col-span-7 space-y-6 rounded-2xl border border-line/45 bg-card p-5 sm:p-8 shadow-xs h-max">
            {checkoutNotice && (
              <NoticeBanner tone={checkoutNotice.tone} onDismiss={() => setCheckoutNotice(null)}>
                {checkoutNotice.text}
              </NoticeBanner>
            )}

            <div className="flex items-center justify-between border-b border-line/35 pb-3">
              <h1 className="text-xl sm:text-2xl font-heading font-bold text-ink">Customer Details</h1>
              <span className="text-[11px] font-medium text-ink-soft">Fast 1-step checkout</span>
            </div>

            {user && (
              <div className="space-y-3">
                {savedAddressesError ? <p className="text-sm text-red-500">{savedAddressesError}</p> : null}

                {savedAddressesLoading ? (
                  <p className="text-xs text-ink-soft">Loading saved addresses...</p>
                ) : (
                  savedAddresses.map((address) => (
                    <div
                      key={address.id}
                      className={`flex items-start justify-between gap-4 rounded-xl border p-3.5 transition-colors ${
                        selectedAddressId === address.id ? 'border-accent bg-surface-2/60' : 'border-line/45 bg-surface/50'
                      }`}
                    >
                      <button type="button" onClick={() => applyAddressToForm(address)} className="flex flex-1 items-start gap-3 text-left">
                        <span
                          aria-hidden="true"
                          className={`mt-1 h-4 w-4 shrink-0 rounded-full border ${
                            selectedAddressId === address.id ? 'border-[5px] border-accent' : 'border-line'
                          }`}
                        />
                        <span className="text-xs sm:text-sm">
                          <span className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                            {getEffectiveAddressName(address.fullName, profileFullName)}
                            {address.isDefault ? (
                              <span className="rounded-full bg-badge/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-badge">
                                Default
                              </span>
                            ) : null}
                          </span>
                          <span className="mt-0.5 block text-ink-soft">
                            {address.addressLine}, {address.city}, {address.state} {address.pincode}
                          </span>
                          <span className="block text-ink-soft">{address.phone}</span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditAddressModal(address)}
                        className="text-xs font-semibold text-accent underline underline-offset-4 hover:text-accent-strong"
                      >
                        Edit
                      </button>
                    </div>
                  ))
                )}

                <button
                  type="button"
                  onClick={openAddAddressModal}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line/60 bg-surface-2/60 px-3.5 py-1.5 text-xs font-semibold text-accent hover:border-accent transition-colors"
                >
                  + Add new address
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="checkout-full-name" className="block text-xs font-semibold text-ink mb-1.5">
                  Full Name *
                </label>
                <input
                  id="checkout-full-name"
                  name="firstName"
                  autoComplete="name"
                  placeholder="Enter your full name"
                  value={`${formData.firstName}${formData.lastName ? ` ${formData.lastName}` : ''}`}
                  onChange={(event) => {
                    const raw = event.target.value;
                    const parts = raw.trimStart().split(/\s+/);
                    const firstName = parts[0] || '';
                    const lastName = parts.slice(1).join(' ');
                    setSelectedAddressId(null);
                    setFormData((prev) => ({ ...prev, firstName, lastName }));
                    if (touched.firstName || submitted) {
                      setTouched((prev) => ({ ...prev, firstName: true, lastName: true }));
                    }
                  }}
                  onBlur={() => setTouched((prev) => ({ ...prev, firstName: true, lastName: true }))}
                  aria-invalid={Boolean((touched.firstName || submitted) && errors.firstName)}
                  className={`${INPUT_CLASS} ${(touched.firstName || submitted) && errors.firstName ? 'border-red-600' : 'border-line/55'}`}
                />
                {renderFieldError('firstName')}
              </div>

              <div>
                <label htmlFor="checkout-phone" className="block text-xs font-semibold text-ink mb-1.5">
                  Phone Number *
                </label>
                <input
                  id="checkout-phone"
                  {...fieldProps('phone')}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="10-digit mobile number"
                />
                {renderFieldError('phone')}
              </div>

              <div>
                <label htmlFor="checkout-email" className="block text-xs font-semibold text-ink mb-1.5">
                  Email *
                </label>
                <input
                  id="checkout-email"
                  {...fieldProps('email')}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="For order updates & invoice"
                />
                {renderFieldError('email')}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="checkout-address" className="block text-xs font-semibold text-ink mb-1.5">
                  Delivery Address *
                </label>
                <input
                  id="checkout-address"
                  {...fieldProps('address')}
                  autoComplete="address-line1"
                  placeholder="House no., building, street, area"
                />
                {renderFieldError('address')}
              </div>

              <div>
                <label htmlFor="checkout-pincode" className="block text-xs font-semibold text-ink mb-1.5">
                  PIN Code * {pincodeLookingUp ? <span className="text-ink-muted font-normal">(Looking up...)</span> : null}
                </label>
                <input
                  id="checkout-pincode"
                  {...fieldProps('pincode')}
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="postal-code"
                  placeholder="6-digit PIN code"
                />
                {renderFieldError('pincode')}
              </div>

              <div>
                <label htmlFor="checkout-city" className="block text-xs font-semibold text-ink mb-1.5">
                  City *
                </label>
                <input id="checkout-city" {...fieldProps('city')} autoComplete="address-level2" placeholder="City" />
                {renderFieldError('city')}
              </div>

              <div>
                <label htmlFor="checkout-state" className="block text-xs font-semibold text-ink mb-1.5">
                  State *
                </label>
                <select id="checkout-state" {...fieldProps('state')} autoComplete="address-level1">
                  <option value="">Select state</option>
                  {INDIA_STATES.map((state) => (
                    <option key={state} value={state}>{state}</option>
                  ))}
                </select>
                {renderFieldError('state')}
              </div>

              <div>
                <label htmlFor="checkout-apartment" className="block text-xs font-semibold text-ink mb-1.5">
                  Landmark (optional)
                </label>
                <input id="checkout-apartment" {...fieldProps('apartment')} autoComplete="address-line2" placeholder="Apartment, suite, landmark" />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs text-ink-soft pt-1">
              <input
                type="checkbox"
                checked={saveInfo}
                onChange={(event) => setSaveInfo(event.target.checked)}
                className="h-4 w-4 rounded border-line accent-accent"
              />
              Save my details for faster checkout next time
            </label>
          </div>

          {/* Right Card: Payment Method + Summary + Place Order */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-2xl border border-line/45 bg-card p-5 sm:p-7 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-line/35 pb-3">
                <h2 className="text-xl font-heading font-bold text-ink">Payment Method</h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-ink-soft">
                  <Lock className="h-3 w-3 text-accent" /> Secure
                </span>
              </div>

              {isPaymentUnavailable && (
                <NoticeBanner tone="error">
                  Online payments are temporarily unavailable. Please try again later.
                </NoticeBanner>
              )}

              <div role="radiogroup" aria-label="Payment method" className="space-y-3">
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3.5 transition-all ${
                    !isCod
                      ? 'border-accent bg-surface-2/70 ring-1 ring-accent/20 shadow-xs'
                      : 'border-line/45 hover:border-line hover:bg-surface-2/35'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMode"
                    value="prepaid"
                    checked={!isCod}
                    onChange={() => setPaymentMode('prepaid')}
                    disabled={isPaymentBusy}
                    className="mt-1 h-4 w-4 accent-accent"
                  />
                  <span className="flex-1 min-w-0">
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-semibold text-ink">
                        <CreditCard className="h-4 w-4 text-accent shrink-0" strokeWidth={1.75} />
                        <span>Pay Online</span>
                      </span>
                      <span className="font-bold tabular-nums text-ink shrink-0">{formatMoney(orderTotal)}</span>
                    </span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {['UPI', 'Cards', 'Netbanking', 'Wallets'].map((method) => (
                        <span
                          key={method}
                          className="rounded-md border border-line/50 bg-card px-2 py-0.5 text-[10px] font-semibold text-ink-soft"
                        >
                          {method}
                        </span>
                      ))}
                    </span>
                  </span>
                </label>

                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3.5 transition-all ${
                    isCod
                      ? 'border-accent bg-surface-2/70 ring-1 ring-accent/20 shadow-xs'
                      : 'border-line/45 hover:border-line hover:bg-surface-2/35'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMode"
                    value="cod"
                    checked={isCod}
                    onChange={() => setPaymentMode('cod')}
                    disabled={isPaymentBusy}
                    className="mt-1 h-4 w-4 accent-accent"
                  />
                  <span className="flex-1 min-w-0">
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-semibold text-ink">
                        <Banknote className="h-4 w-4 text-accent shrink-0" strokeWidth={1.75} />
                        <span>Cash on Delivery</span>
                      </span>
                      <span className="font-bold tabular-nums text-ink shrink-0">{formatMoney(codSplit.advance)} now</span>
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink-soft">
                      <span>Advance: <strong className="text-ink tabular-nums">{formatMoney(codSplit.advance)}</strong></span>
                      <span>On delivery: <strong className="text-ink tabular-nums">{formatMoney(codSplit.balance)}</strong></span>
                    </span>
                  </span>
                </label>
              </div>

              <div className="hidden lg:block border-t border-line/35 pt-4">
                {orderSummary}
              </div>

              <button
                type="submit"
                disabled={isPayDisabled}
                className="hidden lg:flex w-full items-center justify-center gap-2 rounded-full bg-accent py-4 text-xs sm:text-sm font-semibold text-white transition-all hover:bg-accent-strong disabled:opacity-60 shadow-sm"
              >
                {isPaymentBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{payButtonLabel}</span>
              </button>

              <div className="flex items-center justify-center gap-2 rounded-xl border border-line/35 bg-surface-2/40 px-3 py-2 text-[11px] font-medium text-ink-soft">
                <ShieldCheck className="h-4 w-4 text-badge shrink-0" />
                <span>256-bit SSL encrypted · Powered by Razorpay</span>
              </div>

              <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-ink-muted">
                <Link href="/refund-policy" className="underline underline-offset-4 hover:text-accent">Refund policy</Link>
                <Link href="/shipping-policy" className="underline underline-offset-4 hover:text-accent">Shipping policy</Link>
                <Link href="/privacy-policy" className="underline underline-offset-4 hover:text-accent">Privacy policy</Link>
                <Link href="/terms-of-service" className="underline underline-offset-4 hover:text-accent">Terms</Link>
              </p>
            </div>
          </div>

          {/* Sticky pay bar on mobile */}
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line/45 bg-surface/95 p-4 backdrop-blur-md lg:hidden">
            <button
              type="submit"
              disabled={isPayDisabled}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-accent px-4 py-3.5 text-center text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-accent-strong disabled:opacity-60 shadow-sm"
            >
              {isPaymentBusy && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{payButtonLabel}</span>
            </button>
          </div>
        </form>
      </div>

      <CouponModal
        isOpen={isCouponModalOpen}
        onClose={() => setCouponModalOpen(false)}
        cartTotal={total}
        onApply={(_amount, code) => void applyCoupon(code)}
      />

      <AddressModal
        isOpen={isAddressModalOpen}
        onClose={() => {
          if (addressSaving) return;
          setIsAddressModalOpen(false);
          setEditingAddress(null);
          setAddressModalError(null);
        }}
        onSave={handleSaveAddress}
        initialAddress={editingAddress}
        loading={addressSaving}
        error={addressModalError}
      />

      {paymentStage === 'verifying' && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface/85 px-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-2xl border border-line/45 bg-card p-6 text-center shadow-lg">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent/10 text-accent">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
            <h3 className="font-heading text-lg font-bold text-ink">Confirming your payment</h3>
            <p className="mt-1.5 text-xs sm:text-sm text-ink-soft">
              Please wait a moment and do not refresh or press back.
            </p>
          </div>
        </div>
      )}

      <Script src={RAZORPAY_SCRIPT_SRC} strategy="afterInteractive" />
    </main>
  );
}
