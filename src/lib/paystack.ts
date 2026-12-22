/**
 * Lazy loader for Paystack InlineJS v2 (`https://js.paystack.co/v2/inline.js`).
 * Uses `resumeTransaction(accessCode, callbacks)` so the customer completes
 * checkout in an embedded Paystack modal without leaving UrgentHelp, while the
 * backend remains the sole authority for transaction initialization and amounts.
 */

const PAYSTACK_INLINE_V2_SRC = 'https://js.paystack.co/v2/inline.js';

export interface PaystackTransactionResult {
  reference?: string;
  status?: string;
}

export interface PaystackPopupCallbacks {
  onSuccess?: (transaction: PaystackTransactionResult) => void;
  onCancel?: () => void;
  onError?: (error: { message?: string }) => void;
}

interface PaystackPopInstance {
  resumeTransaction: (accessCode: string, callbacks?: PaystackPopupCallbacks) => void;
}

interface PaystackPopConstructor {
  new (): PaystackPopInstance;
}

declare global {
  interface Window {
    PaystackPop?: PaystackPopConstructor;
  }
}

let loaderPromise: Promise<PaystackPopConstructor> | null = null;

function loadPaystackInline(): Promise<PaystackPopConstructor> {
  if (window.PaystackPop) {
    return Promise.resolve(window.PaystackPop);
  }
  if (loaderPromise) {
    return loaderPromise;
  }
  loaderPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${PAYSTACK_INLINE_V2_SRC}"]`,
    );
    const script = existing ?? document.createElement('script');
    const onLoad = () => {
      if (window.PaystackPop) {
        resolve(window.PaystackPop);
      } else {
        reject(new Error('Paystack inline script loaded without PaystackPop'));
      }
    };
    const onError = () => {
      loaderPromise = null;
      reject(new Error('Failed to load Paystack checkout script'));
    };
    script.addEventListener('load', onLoad, { once: true });
    script.addEventListener('error', onError, { once: true });
    if (!existing) {
      script.src = PAYSTACK_INLINE_V2_SRC;
      script.async = true;
      document.head.appendChild(script);
    }
  });
  return loaderPromise;
}

export async function resumePaystackTransaction(
  accessCode: string,
  callbacks: PaystackPopupCallbacks,
): Promise<void> {
  const PaystackPop = await loadPaystackInline();
  const popup = new PaystackPop();
  popup.resumeTransaction(accessCode, callbacks);
}

export function isMockCheckoutUrl(url: string | null | undefined): boolean {
  return Boolean(url && url.includes('/mock/'));
}

export function extractPaystackAccessCode(url: string | null | undefined): string | null {
  if (!url || isMockCheckoutUrl(url)) return null;
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== 'checkout.paystack.com') return null;
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length === 1 && segments[0]) return segments[0];
    return null;
  } catch {
    return null;
  }
}
