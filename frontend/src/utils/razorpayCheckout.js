import { apiRequest } from '../api/client';
import { RAZORPAY_KEY_ID } from '../config';

function loadRazorpaySdk() {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export async function openRazorpayPayment({
  orderId,
  razorpayOrderId,
  total,
  keyId: providedKeyId,
  customerEmail,
  onVerified,
  onDismiss,
  onError,
}) {
  try {
    const sdkLoaded = await loadRazorpaySdk();
    if (!sdkLoaded) {
      throw new Error('Razorpay SDK failed to load. Check your network connection.');
    }

    let keyId = providedKeyId || RAZORPAY_KEY_ID;
    if (!keyId) {
      const cfg = await apiRequest('/api/config/razorpay', { role: 'customer' });
      keyId = cfg.keyId;
    }

    if (!keyId) {
      throw new Error('Razorpay Key ID is not configured.');
    }

    const rzp = new window.Razorpay({
      key: keyId,
      amount: Math.round(total * 100),
      currency: 'INR',
      order_id: razorpayOrderId,
      name: 'SelfpieBlink Checkout',
      description: `Order ${orderId}`,
      prefill: {
        email: customerEmail || 'customer@example.com',
      },
      theme: { color: '#4f46e5' },
      handler: async (response) => {
        try {
          const verifiedRes = await apiRequest('/api/orders/verify-payment', {
            method: 'POST',
            role: 'customer',
            body: {
              orderIdString: orderId,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            },
          });
          onVerified?.(verifiedRes.data);
        } catch (err) {
          onError?.(err.message || 'Payment verification failed. Please retry.');
        }
      },
      modal: {
        ondismiss: () => {
          onDismiss?.();
        },
      },
    });

    rzp.open();
  } catch (err) {
    onError?.(err.message || 'Unable to launch payment modal');
  }
}
