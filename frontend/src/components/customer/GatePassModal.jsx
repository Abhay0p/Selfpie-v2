import { useState, useEffect, useCallback } from 'react';
import { X, Clock, CheckCircle2, PackageCheck, ShoppingBag, Loader2, ShieldCheck, XCircle } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { apiRequest, getStoredToken } from '../../api/client';
import { useCartStore } from '../../store/useCartStore';
import { useSocket } from '../../hooks/useSocket';
import { openRazorpayPayment } from '../../utils/razorpayCheckout';

export default function GatePassModal({ isOpen, onClose, customerEmail }) {
  const { activeOrderId, setActiveOrderId, clearCart } = useCartStore();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  const token = getStoredToken('customer');

  const loadActiveOrder = useCallback(async () => {
    if (!token) return null;
    const query = activeOrderId ? `?orderIdString=${encodeURIComponent(activeOrderId)}` : '';
    const res = await apiRequest(`/api/orders/my-active${query}`, { role: 'customer' });
    return res.data;
  }, [token, activeOrderId]);

  const fetchActiveOrder = useCallback(() => {
    if (!token) return;
    setLoading(true);
    setError('');
    loadActiveOrder()
      .then((data) => {
        setOrder(data);
        if (data?.orderIdString && data.orderIdString !== activeOrderId) {
          setActiveOrderId(data.orderIdString);
        }
      })
      .catch((err) => {
        if (err.status === 404) {
          setOrder(null);
          setActiveOrderId(null);
        } else {
          setError(err.message || 'Unable to load active order');
        }
      })
      .finally(() => setLoading(false));
  }, [token, activeOrderId, loadActiveOrder, setActiveOrderId]);

  useEffect(() => {
    if (!isOpen || !token) return undefined;
    let cancelled = false;
    loadActiveOrder()
      .then((data) => {
        if (cancelled) return;
        setOrder(data);
        setError('');
        if (data?.orderIdString && data.orderIdString !== activeOrderId) {
          setActiveOrderId(data.orderIdString);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err.status === 404) {
          setOrder(null);
          setActiveOrderId(null);
        } else {
          setError(err.message || 'Unable to load active order');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, token, activeOrderId, loadActiveOrder, setActiveOrderId]);

  useSocket({
    token,
    enabled: Boolean(token && (order?.orderIdString || activeOrderId)),
    rooms: [{ type: 'order', id: order?.orderIdString || activeOrderId }],
    onConnect: () => {
      if (isOpen) fetchActiveOrder();
    },
    events: {
      order_status_changed: ({ orderId, status }) => {
        if (!orderId) return;
        const targetId = order?.orderIdString || activeOrderId;
        if (orderId !== targetId) return;

        if (status === 'Completed' || status === 'Rejected') {
          setOrder((prev) => (prev ? { ...prev, status } : prev));
          setActiveOrderId(null);
        } else {
          setOrder((prev) => (prev ? { ...prev, status } : prev));
        }
      },
    },
  });

  const handlePayPendingOrder = async () => {
    if (!order) return;
    setPaying(true);
    setError('');
    await openRazorpayPayment({
      orderId: order.orderIdString,
      razorpayOrderId: order.razorpayOrderId,
      total: order.total,
      customerEmail,
      onVerified: (updatedOrder) => {
        setPaying(false);
        clearCart();
        if (updatedOrder) {
          setOrder(updatedOrder);
        } else {
          fetchActiveOrder();
        }
      },
      onDismiss: () => {
        setPaying(false);
      },
      onError: (msg) => {
        setPaying(false);
        setError(msg);
      },
    });
  };

  if (!isOpen) return null;

  const isGatePassActive = order && ['Pending', 'Accepted', 'Ready for Pickup'].includes(order.status);

  const renderStatusBadge = (status) => {
    if (status === 'Pending') return <Clock className="w-5 h-5 text-amber-400" />;
    if (status === 'Accepted') return <CheckCircle2 className="w-5 h-5 text-indigo-400" />;
    if (status === 'Ready for Pickup') return <PackageCheck className="w-5 h-5 text-emerald-400" />;
    if (status === 'Rejected') return <XCircle className="w-5 h-5 text-rose-400" />;
    return <ShoppingBag className="w-5 h-5 text-emerald-400" />;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-md" onClick={onClose} />
      <div className="glass-dark w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-[2rem] sm:rounded-[2.5rem] p-5 sm:p-7 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center relative z-10 border border-slate-700/70">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 sm:top-5 sm:right-5 p-2.5 bg-slate-800/80 hover:bg-slate-700 rounded-full text-slate-300"
        >
          <X className="w-5 h-5" />
        </button>

        {loading ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
            <p className="text-slate-400 text-sm">Loading Digital Gate Pass...</p>
          </div>
        ) : !order ? (
          <div className="py-12 space-y-2">
            <ShoppingBag className="w-10 h-10 text-slate-600 mx-auto mb-2" />
            <h3 className="text-xl font-black text-white">No Active Order</h3>
            <p className="text-slate-400 text-sm">Add items to your cart and checkout to unlock a Gate Pass.</p>
          </div>
        ) : order.status === 'Pending Payment' ? (
          <div className="py-4 space-y-5">
            <h3 className="text-2xl font-black text-white">Complete Payment</h3>
            <p className="text-slate-400 text-sm">
              Order <span className="font-mono text-indigo-300">{order.orderIdString}</span> is awaiting Razorpay confirmation.
            </p>
            <div className="bg-indigo-950/40 border border-indigo-500/30 p-6 rounded-3xl">
              <p className="text-xs font-bold text-indigo-400 uppercase tracking-widest mb-1">Total Payable</p>
              <p className="text-4xl font-black text-white">₹{order.total}</p>
            </div>
            {error && (
              <div className="bg-rose-900/40 border border-rose-500/30 text-rose-300 p-3 rounded-xl text-xs font-semibold">
                {error}
              </div>
            )}
            <button
              onClick={handlePayPendingOrder}
              disabled={paying}
              className="w-full py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-2xl font-bold shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {paying ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Pay with Razorpay'}
            </button>
          </div>
        ) : order.status === 'Completed' ? (
          <div className="py-10 space-y-3">
            <CheckCircle2 className="w-16 h-16 text-emerald-400 mx-auto" />
            <h3 className="text-2xl font-black text-white">Exit Verified!</h3>
            <p className="text-slate-400 text-sm">
              Order <span className="font-mono text-emerald-300">{order.orderIdString}</span> is complete. Thank you for shopping with SelfpieBlink.
            </p>
          </div>
        ) : order.status === 'Rejected' ? (
          <div className="py-10 space-y-3">
            <XCircle className="w-16 h-16 text-rose-400 mx-auto" />
            <h3 className="text-2xl font-black text-white">Order Declined</h3>
            <p className="text-slate-400 text-sm">
              The merchant declined <span className="font-mono text-rose-300">{order.orderIdString}</span> and stock has been restored.
            </p>
          </div>
        ) : isGatePassActive ? (
          <div className="space-y-5 pt-2">
            <div className="bg-gradient-to-b from-emerald-950/50 to-slate-900/90 p-6 rounded-3xl border-2 border-emerald-500/30 space-y-4">
              <div className="flex items-center justify-center gap-2 text-emerald-400 border-b border-emerald-500/30 border-dashed pb-3">
                <ShieldCheck className="w-5 h-5" />
                <span className="text-lg font-black tracking-wide">SIGNED GATE PASS</span>
              </div>

              {order.shopName && (
                <p className="font-bold text-white text-base uppercase tracking-wide">{order.shopName}</p>
              )}

              <div className="bg-white p-3.5 rounded-2xl mx-auto w-fit shadow-lg">
                <QRCodeSVG
                  value={order.gatePassToken || order.orderIdString}
                  size={200}
                  level="M"
                  fgColor="#064e3b"
                />
              </div>

              <div className="inline-flex items-center gap-2 bg-emerald-950/60 border border-emerald-500/30 px-4 py-1.5 rounded-xl">
                <span className="font-mono font-bold text-emerald-300 tracking-widest">
                  {order.orderIdString}
                </span>
              </div>

              <div className="flex items-center justify-center gap-2 text-sm font-bold text-slate-200">
                {renderStatusBadge(order.status)}
                <span>Status: {order.status}</span>
              </div>

              <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-800">
                <div className="flex items-center justify-between">
                  <div className="flex flex-col items-center gap-1.5">
                    <div className="w-3.5 h-3.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.7)]" />
                    <span className="text-[10px] font-bold text-emerald-300">Paid</span>
                  </div>
                  <div
                    className={`flex-1 h-1 mx-2 rounded-full ${
                      ['Accepted', 'Ready for Pickup'].includes(order.status) ? 'bg-emerald-500' : 'bg-slate-700'
                    }`}
                  />
                  <div className="flex flex-col items-center gap-1.5">
                    <div
                      className={`w-3.5 h-3.5 rounded-full ${
                        ['Accepted', 'Ready for Pickup'].includes(order.status)
                          ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.7)]'
                          : 'bg-slate-700'
                      }`}
                    />
                    <span className="text-[10px] font-bold text-slate-400">Preparing</span>
                  </div>
                  <div
                    className={`flex-1 h-1 mx-2 rounded-full ${
                      order.status === 'Ready for Pickup' ? 'bg-emerald-500' : 'bg-slate-700'
                    }`}
                  />
                  <div className="flex flex-col items-center gap-1.5">
                    <div
                      className={`w-3.5 h-3.5 rounded-full ${
                        order.status === 'Ready for Pickup'
                          ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.7)]'
                          : 'bg-slate-700'
                      }`}
                    />
                    <span className="text-[10px] font-bold text-slate-400">Ready</span>
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-400">
                Show this QR at the store exit gate. Est. prep: {order.estPrepTime || 15} mins.
              </p>

              {order.items?.length > 0 && (
                <div className="text-left border-t border-emerald-500/20 pt-3 max-h-36 overflow-y-auto">
                  <p className="text-[11px] font-bold text-slate-400 uppercase mb-2">
                    Items ({order.items.length}) • Total ₹{order.total}
                  </p>
                  <ul className="space-y-1 text-xs text-slate-200">
                    {order.items.map((it, idx) => (
                      <li key={idx} className="flex justify-between bg-slate-900/60 px-3 py-1.5 rounded-lg">
                        <span className="truncate mr-2">{it.name}</span>
                        <span className="font-bold text-emerald-400 shrink-0">x{it.quantity}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
