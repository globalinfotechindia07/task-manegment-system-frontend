export const loadRazorpaySDK = () => {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if (window.Razorpay) return resolve(true);
    const existingScript = document.getElementById('razorpay-checkout-js');
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(true), { once: true });
      existingScript.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.id = 'razorpay-checkout-js';
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export const loadCashfreeSDK = () => {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if (window.Cashfree) return resolve(true);
    const existingScript = document.getElementById('cashfree-checkout-js');
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(true), { once: true });
      existingScript.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.id = 'cashfree-checkout-js';
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export const openCashfreeCheckout = async ({ paymentSessionId, mode = 'sandbox' }) => {
  const loaded = await loadCashfreeSDK();
  if (!loaded || !window.Cashfree) {
    return {
      ok: false,
      sdkUnavailable: true,
      error: 'Could not load Cashfree SDK. Check your internet connection.',
    };
  }

  const cashfree = window.Cashfree({
    mode: mode === 'production' ? 'production' : 'sandbox',
  });

  const result = await cashfree.checkout({
    paymentSessionId,
    redirectTarget: '_modal',
  });

  if (result?.error) {
    return {
      ok: false,
      error: result.error?.message || 'Cashfree payment was cancelled or failed.',
    };
  }

  return { ok: true, result };
};

