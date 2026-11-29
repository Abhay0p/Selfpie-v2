import { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, PackageCheck, Loader2, RefreshCw } from 'lucide-react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { apiRequest } from '../../api/client';

export default function MerchantDashboard({ shopId, activeOrders, loadingQueue, onUpdateStatus, onRefresh }) {
  const [kpis, setKpis] = useState({ salesToday: 0, ordersToday: 0, itemsInStock: 0 });
  const [actionError, setActionError] = useState('');

  const fetchKpiData = useCallback(async () => {
    if (!shopId) return null;
    const [historyRes, inventoryRes] = await Promise.all([
      apiRequest(`/api/history/${shopId}`, { role: 'merchant' }),
      apiRequest(`/api/inventory/${shopId}`, { role: 'merchant' }),
    ]);
    const itemsInStock = (inventoryRes.data || []).reduce((sum, item) => sum + (item.stock || 0), 0);
    return {
      salesToday: historyRes.kpis?.salesToday ?? 0,
      ordersToday: historyRes.kpis?.ordersToday ?? 0,
      itemsInStock,
    };
  }, [shopId]);

  const loadKpis = useCallback(() => {
    fetchKpiData()
      .then((data) => {
        if (data) setKpis(data);
      })
      .catch(() => {});
  }, [fetchKpiData]);

  useEffect(() => {
    let cancelled = false;
    fetchKpiData()
      .then((data) => {
        if (!cancelled && data) setKpis(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [fetchKpiData, activeOrders.length]);

  const handleStatus = async (orderIdString, status) => {
    setActionError('');
    const result = await onUpdateStatus(orderIdString, status);
    if (!result.success) {
      setActionError(result.error || 'Failed to update order status');
    } else {
      loadKpis();
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h2 className="text-3xl font-black text-white">Live Queue-Buster</h2>
          <p className="text-slate-400 text-sm">Real-time store orders and today&apos;s metrics.</p>
        </div>
        <button
          onClick={() => {
            onRefresh();
            loadKpis();
          }}
          className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-sm font-bold text-slate-200 flex items-center gap-2"
        >
          <RefreshCw className="w-4 h-4" /> Sync Queue
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {[
          { title: 'Sales Today', value: `₹${kpis.salesToday}`, glow: 'from-emerald-400 to-teal-500' },
          { title: 'Units In Stock', value: kpis.itemsInStock, glow: 'from-indigo-400 to-purple-500' },
          { title: 'Pending Exits', value: activeOrders.length, glow: 'from-amber-400 to-rose-500' },
        ].map((card) => (
          <div
            key={card.title}
            className="glass-dark rounded-3xl p-6 relative overflow-hidden border border-slate-700/70"
          >
            <div
              className={`absolute -top-10 -right-10 w-36 h-36 bg-gradient-to-br ${card.glow} opacity-20 rounded-full blur-2xl`}
            />
            <p className="text-slate-400 font-bold uppercase text-xs tracking-wider mb-2">{card.title}</p>
            <h3 className="text-3xl font-black text-white relative z-10">{card.value}</h3>
          </div>
        ))}
      </div>

      {actionError && (
        <div className="bg-rose-900/40 border border-rose-500/30 text-rose-300 p-4 rounded-2xl text-sm font-semibold">
          {actionError}
        </div>
      )}

      <div>
        <h3 className="text-xl font-bold text-white mb-4">Active Floor Queue</h3>
        {loadingQueue ? (
          <div className="py-12 flex justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
          </div>
        ) : activeOrders.length === 0 ? (
          <div className="text-center py-12 glass-dark rounded-3xl text-slate-400 font-semibold border border-slate-800">
            No active orders in queue right now.
          </div>
        ) : (
          <div className="space-y-4">
            <AnimatePresence>
              {activeOrders.map((order) => (
                <Motion.div
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  key={order.orderIdString}
                  className="glass-dark p-6 rounded-3xl border border-slate-700/60 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono font-bold text-slate-200 bg-slate-800 px-3 py-1 rounded-lg text-sm border border-slate-700">
                        {order.orderIdString}
                      </span>
                      <span
                        className={`px-3 py-1 font-bold text-xs rounded-full border ${
                          order.status === 'Pending'
                            ? 'bg-amber-900/30 text-amber-300 border-amber-500/30'
                            : order.status === 'Accepted'
                              ? 'bg-indigo-900/30 text-indigo-300 border-indigo-500/30'
                              : 'bg-emerald-900/30 text-emerald-300 border-emerald-500/30'
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-xl font-black text-emerald-400">₹{order.total}</span>
                      <span className="text-slate-400 text-xs ml-2">
                        ({order.items?.length || 0} items)
                      </span>
                    </div>
                  </div>

                  <div className="bg-slate-900/70 p-4 rounded-2xl border border-slate-800 max-h-36 overflow-y-auto">
                    <ul className="text-sm text-slate-200 space-y-1">
                      {(order.items || []).map((it, idx) => (
                        <li key={idx} className="flex justify-between">
                          <span>
                            • {it.quantity}x {it.name}
                          </span>
                          <span className="text-slate-400">₹{it.price * it.quantity}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    {order.status === 'Pending' && (
                      <>
                        <button
                          onClick={() => handleStatus(order.orderIdString, 'Accepted')}
                          className="flex-1 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold rounded-xl flex justify-center items-center gap-2 text-sm"
                        >
                          <CheckCircle2 className="w-4 h-4" /> Accept Order
                        </button>
                        <button
                          onClick={() => handleStatus(order.orderIdString, 'Rejected')}
                          className="px-6 py-3 bg-rose-900/40 hover:bg-rose-900/60 text-rose-300 border border-rose-500/30 font-bold rounded-xl text-sm"
                        >
                          Decline &amp; Restore Stock
                        </button>
                      </>
                    )}
                    {order.status === 'Accepted' && (
                      <>
                        <button
                          onClick={() => handleStatus(order.orderIdString, 'Ready for Pickup')}
                          className="flex-1 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-bold rounded-xl flex justify-center items-center gap-2 text-sm"
                        >
                          <PackageCheck className="w-4 h-4" /> Mark Ready for Pickup
                        </button>
                        <button
                          onClick={() => handleStatus(order.orderIdString, 'Rejected')}
                          className="px-5 py-3 bg-rose-900/40 hover:bg-rose-900/60 text-rose-300 border border-rose-500/30 font-bold rounded-xl text-sm"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {order.status === 'Ready for Pickup' && (
                      <div className="w-full text-center py-3 px-4 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 font-bold text-sm">
                        Ready for Pickup — Awaiting Gate Scanner Verification
                      </div>
                    )}
                  </div>
                </Motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
