import { useState, useEffect, useCallback } from 'react';
import { Loader2 } from 'lucide-react';
import { apiRequest, getStoredToken } from '../../api/client';
import { useSocket } from '../../hooks/useSocket';

export default function OrderHistory({ shopId }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const token = getStoredToken('merchant');

  const loadHistory = useCallback(async () => {
    if (!shopId) return [];
    const res = await apiRequest(`/api/history/${shopId}`, { role: 'merchant' });
    return res.data || [];
  }, [shopId]);

  const fetchHistory = useCallback(() => {
    if (!shopId) return;
    loadHistory()
      .then((data) => {
        setHistory(data);
        setError('');
      })
      .catch((err) => setError(err.message || 'Failed to load order history'))
      .finally(() => setLoading(false));
  }, [shopId, loadHistory]);

  useEffect(() => {
    let cancelled = false;
    loadHistory()
      .then((data) => {
        if (!cancelled) {
          setHistory(data);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Failed to load order history');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadHistory]);

  useSocket({
    token,
    enabled: Boolean(token && shopId),
    rooms: [{ type: 'merchant' }],
    events: {
      order_received: () => fetchHistory(),
      order_status_changed: () => fetchHistory(),
    },
  });

  if (loading) {
    return (
      <div className="p-12 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-black text-white">Order History</h2>
        <p className="text-slate-400 text-sm">Real-time log of paid, completed, and declined store orders.</p>
      </div>

      {error && (
        <div className="bg-rose-900/40 border border-rose-500/30 text-rose-300 p-3 rounded-xl text-sm font-semibold">
          {error}
        </div>
      )}

      {history.length === 0 ? (
        <div className="text-center py-12 glass-dark rounded-3xl text-slate-400 font-semibold border border-slate-800">
          No order history found yet.
        </div>
      ) : (
        <div className="space-y-3">
          {history.map((order) => (
            <div
              key={order._id || order.orderIdString}
              className="bg-slate-900/70 border border-slate-800 p-5 rounded-3xl flex flex-wrap justify-between items-center gap-4"
            >
              <div>
                <div className="flex items-center gap-2.5 mb-1.5">
                  <span className="font-mono font-bold text-slate-200 bg-slate-800 px-3 py-1 rounded-lg text-xs border border-slate-700">
                    {order.orderIdString}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 font-bold text-xs rounded-full border ${
                      order.status === 'Completed'
                        ? 'bg-emerald-950/50 text-emerald-300 border-emerald-500/30'
                        : order.status === 'Rejected'
                          ? 'bg-rose-950/50 text-rose-300 border-rose-500/30'
                          : 'bg-indigo-950/50 text-indigo-300 border-indigo-500/30'
                    }`}
                  >
                    {order.status}
                  </span>
                </div>
                <p className="text-slate-500 text-xs mb-2">{new Date(order.createdAt).toLocaleString()}</p>
                <p className="text-sm text-slate-200 font-semibold">
                  {(order.items || []).map((i) => `${i.quantity}x ${i.name}`).join(' • ')}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">Total</p>
                <p className="text-2xl font-black text-emerald-400">₹{order.total}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
