import { useState } from 'react';
import { ShoppingBag, Plus, Minus, ChevronUp, Clock, Loader2, Trash2, AlertTriangle } from 'lucide-react';
import { motion as Motion } from 'framer-motion';
import { apiRequest } from '../../api/client';
import { useCartStore } from '../../store/useCartStore';
import { openRazorpayPayment } from '../../utils/razorpayCheckout';

export default function CartDrawer({ customerEmail, onOrderPaid }) {
  const { cartItems, currentShopId, updateQuantity, clearCart, setActiveOrderId } = useCartStore();
  const [isOpen, setIsOpen] = useState(false);
  const [pickupTime, setPickupTime] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [pendingCheckout, setPendingCheckout] = useState(null);

  const totalItems = cartItems.reduce((acc, item) => acc + item.quantity, 0);
  const totalPrice = Math.round(cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0) * 100) / 100;

  const launchPayment = async (checkoutData) => {
    setIsProcessing(true);
    setError('');
    await openRazorpayPayment({
      orderId: checkoutData.orderId,
      razorpayOrderId: checkoutData.razorpayOrderId,
      total: checkoutData.total,
      keyId: checkoutData.keyId,
      customerEmail,
      onVerified: () => {
        setPendingCheckout(null);
        clearCart();
        setIsOpen(false);
        setActiveOrderId(checkoutData.orderId);
        setIsProcessing(false);
        onOrderPaid?.();
      },
      onDismiss: () => {
        setIsProcessing(false);
        setError('Payment cancelled. You can retry checkout anytime.');
      },
      onError: (msg) => {
        setIsProcessing(false);
        setError(msg);
      },
    });
  };

  const handleCheckout = async () => {
    if (!currentShopId || cartItems.length === 0) return;
    setIsProcessing(true);
    setError('');

    try {
      if (pendingCheckout && pendingCheckout.shopId === currentShopId) {
        await launchPayment(pendingCheckout);
        return;
      }

      const res = await apiRequest('/api/checkout', {
        method: 'POST',
        role: 'customer',
        body: {
          shopId: currentShopId,
          pickupTime: pickupTime || 'As soon as possible',
          items: cartItems.map((i) => ({ itemId: i.itemId, quantity: i.quantity })),
        },
      });

      const checkoutData = {
        shopId: currentShopId,
        orderId: res.orderId,
        razorpayOrderId: res.razorpayOrderId,
        total: res.total,
        keyId: res.keyId,
      };
      setPendingCheckout(checkoutData);
      setActiveOrderId(res.orderId);
      await launchPayment(checkoutData);
    } catch (err) {
      setError(err.message || 'Checkout failed.');
      setIsProcessing(false);
    }
  };

  if (totalItems === 0) return null;

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-40"
          onClick={() => setIsOpen(false)}
        />
      )}

      <Motion.div
        initial={{ y: '100%' }}
        animate={{ y: isOpen ? 0 : 'calc(100% - 76px)' }}
        transition={{ type: 'spring', damping: 26, stiffness: 220 }}
        className="fixed inset-x-0 bottom-0 z-50 flex justify-center pointer-events-none"
      >
        <div className="glass-dark w-full max-w-md rounded-t-[2rem] overflow-hidden shadow-2xl pointer-events-auto border-t border-slate-700">
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className="w-full flex items-center justify-between p-5 px-6 bg-gradient-to-r from-indigo-900/90 to-purple-900/90 text-white cursor-pointer border-b border-indigo-500/20"
          >
            <div className="flex items-center gap-3">
              <div className="relative">
                <ShoppingBag className="w-6 h-6" />
                <span className="absolute -top-2 -right-2 w-5 h-5 bg-rose-500 rounded-full flex items-center justify-center text-xs font-bold">
                  {totalItems}
                </span>
              </div>
              <span className="font-bold text-base">Active Cart</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-black text-xl">₹{totalPrice}</span>
              <ChevronUp className={`w-5 h-5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </div>
          </button>

          <div className="p-4 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] max-h-[75dvh] overflow-y-auto space-y-5 bg-slate-950/95">
            <div className="flex justify-between items-center">
              <h3 className="font-black text-white">Your Items</h3>
              <button
                onClick={() => {
                  setPendingCheckout(null);
                  clearCart();
                }}
                className="text-xs font-bold text-rose-300 bg-rose-900/30 border border-rose-500/30 px-3 py-2 rounded-lg flex items-center gap-1 min-h-[36px]"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear
              </button>
            </div>

            <div className="space-y-3">
              {cartItems.map((item) => (
                <div
                  key={item.itemId}
                  className="flex items-center justify-between p-3 sm:p-3.5 bg-slate-900/80 rounded-2xl border border-slate-800 gap-2"
                >
                  <div className="min-w-0 pr-2">
                    <p className="font-bold text-white text-sm truncate">{item.name}</p>
                    <p className="text-emerald-400 font-semibold text-xs">₹{item.price}</p>
                  </div>
                  <div className="flex items-center gap-1.5 sm:gap-2 bg-slate-950 px-2 py-1 rounded-xl border border-slate-800 shrink-0">
                    <button
                      onClick={() => {
                        setPendingCheckout(null);
                        updateQuantity(item.itemId, item.quantity - 1);
                      }}
                      className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center font-bold text-sm text-white">{item.quantity}</span>
                    <button
                      onClick={() => {
                        setPendingCheckout(null);
                        updateQuantity(item.itemId, item.quantity + 1);
                      }}
                      disabled={typeof item.stock === 'number' && item.quantity >= item.stock}
                      className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center bg-indigo-900/60 text-indigo-300 border border-indigo-500/30 rounded-lg disabled:opacity-40"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-slate-900/70 p-4 rounded-2xl border border-slate-800">
              <label className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-indigo-400" /> Preferred Pickup Time
              </label>
              <input
                type="time"
                value={pickupTime}
                onChange={(e) => setPickupTime(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 text-white rounded-xl outline-none focus:border-indigo-500 text-sm"
              />
            </div>

            {error && (
              <div className="bg-rose-900/40 border border-rose-500/30 text-rose-300 p-3 rounded-xl flex items-start gap-2 text-xs font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              onClick={handleCheckout}
              disabled={isProcessing}
              className="w-full py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-2xl font-bold shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" /> Processing Checkout...
                </>
              ) : pendingCheckout ? (
                `Retry Payment • ₹${pendingCheckout.total}`
              ) : (
                `Pay Securely • ₹${totalPrice}`
              )}
            </button>
          </div>
        </div>
      </Motion.div>
    </>
  );
}
