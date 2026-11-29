import { useState, useEffect, useCallback } from 'react';
import {
  ChevronRight,
  LogOut,
  ScanLine,
  Sparkles,
  ShoppingCart,
  Store,
  History,
  X,
  Loader2,
} from 'lucide-react';
import { motion as Motion } from 'framer-motion';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../hooks/useAuth';
import { useCartStore } from '../../store/useCartStore';
import CustomerAuth from './CustomerAuth';
import StoreDiscovery from './StoreDiscovery';
import BarcodeScannerModal from './BarcodeScannerModal';
import SmartListModal from './SmartListModal';
import ManualCatalogModal from './ManualCatalogModal';
import CartDrawer from './CartDrawer';
import GatePassModal from './GatePassModal';

export default function CustomerDashboard() {
  const auth = useAuth('customer');
  const { currentShopId, currentShopName, setShop, activeOrderId, setActiveOrderId } = useCartStore();

  const [showBarcode, setShowBarcode] = useState(false);
  const [showSmartList, setShowSmartList] = useState(false);
  const [showManualCatalog, setShowManualCatalog] = useState(false);
  const [showGatePass, setShowGatePass] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [ordersHistory, setOrdersHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const hydrateActiveOrder = useCallback(async () => {
    if (!auth.isAuthenticated) return;
    try {
      const res = await apiRequest('/api/orders/my-active', { role: 'customer' });
      if (res.data?.orderIdString) {
        setActiveOrderId(res.data.orderIdString);
      }
    } catch {
      // No active order currently
    }
  }, [auth.isAuthenticated, setActiveOrderId]);

  useEffect(() => {
    hydrateActiveOrder();
  }, [hydrateActiveOrder]);

  const openOrderHistory = async () => {
    setShowHistory(true);
    setLoadingHistory(true);
    try {
      const res = await apiRequest('/api/orders/my', { role: 'customer' });
      setOrdersHistory(res.data || []);
    } catch {
      setOrdersHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  if (!auth.isAuthenticated) {
    return <CustomerAuth auth={auth} />;
  }

  return (
    <div className="pb-24">
      <div className="flex flex-wrap justify-between items-center gap-3 glass-dark p-4 px-6 rounded-[2rem] mb-6">
        <div className="flex items-center gap-3">
          {currentShopId && (
            <button
              onClick={() => {
                setShop(null);
                setShowBarcode(false);
                setShowSmartList(false);
                setShowManualCatalog(false);
              }}
              className="flex items-center text-slate-300 font-semibold hover:text-white bg-slate-800/80 px-3.5 py-2 rounded-xl border border-slate-700 text-sm"
            >
              <ChevronRight className="rotate-180 w-4 h-4 mr-1" /> Change Store
            </button>
          )}
          <span className="text-sm text-slate-400 font-medium hidden sm:inline">
            Signed in as <strong className="text-slate-200">{auth.user?.email}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2.5 ml-auto">
          {activeOrderId && (
            <button
              onClick={() => setShowGatePass(true)}
              className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-1.5 shadow-lg shadow-emerald-500/20"
            >
              <Store className="w-4 h-4" /> Gate Pass ({activeOrderId})
            </button>
          )}

          <button
            onClick={openOrderHistory}
            className="bg-slate-800/80 hover:bg-slate-700 text-slate-200 px-3.5 py-2 rounded-xl font-bold text-sm flex items-center gap-1.5 border border-slate-700"
          >
            <History className="w-4 h-4 text-indigo-400" /> Orders
          </button>

          <button
            onClick={() => {
              auth.logout();
              setShop(null);
              setActiveOrderId(null);
            }}
            className="flex items-center text-rose-300 font-bold hover:text-rose-200 bg-rose-900/30 border border-rose-500/30 px-3.5 py-2 rounded-xl text-sm"
          >
            <LogOut className="w-4 h-4 mr-1.5" /> Logout
          </button>
        </div>
      </div>

      {!currentShopId ? (
        <StoreDiscovery onSelectShop={(shop) => setShop(shop._id, shop.shopName)} />
      ) : (
        <Motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-dark rounded-[2.5rem] p-6 md:p-10 relative overflow-hidden"
        >
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-indigo-400 mb-1">
                Checked In Store
              </p>
              <h1 className="text-3xl sm:text-4xl font-black text-white">
                {currentShopName || 'Live Store Checkout'}
              </h1>
              <div className="mt-2 inline-flex items-center gap-2 bg-emerald-950/50 text-emerald-400 px-3 py-1 rounded-full text-xs font-bold border border-emerald-500/30">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Live Inventory & Pricing Synced
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <div className="glass-dark p-6 rounded-3xl flex flex-col text-center hover:bg-slate-800/50 transition-colors">
              <h3 className="text-xl font-bold text-white mb-2">Instant Barcode Scan</h3>
              <p className="text-slate-400 text-xs mb-6 flex-1">
                Scan product barcodes off the shelf with your camera for instant add-to-cart.
              </p>
              <button
                onClick={() => setShowBarcode(true)}
                className="w-full py-3.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white rounded-2xl font-bold flex items-center justify-center gap-2 text-sm"
              >
                <ScanLine className="w-4 h-4 text-indigo-400" /> Open Scanner
              </button>
            </div>

            <div className="glass-dark p-6 rounded-3xl flex flex-col text-center border-indigo-500/30 bg-gradient-to-br from-indigo-950/30 to-purple-950/20">
              <h3 className="text-xl font-bold text-white mb-2">AI Magic List</h3>
              <p className="text-indigo-200/70 text-xs mb-6 flex-1">
                Upload a photo of your handwritten list (English, Hindi, Hinglish) and swap unmatched items.
              </p>
              <button
                onClick={() => setShowSmartList(true)}
                className="w-full py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-2xl font-bold flex items-center justify-center gap-2 text-sm shadow-lg"
              >
                <Sparkles className="w-4 h-4" /> Upload Handwritten List
              </button>
            </div>

            <div className="glass-dark p-6 rounded-3xl flex flex-col text-center border-amber-500/20 hover:bg-amber-950/10 transition-colors">
              <h3 className="text-xl font-bold text-white mb-2">Store Catalog</h3>
              <p className="text-slate-400 text-xs mb-6 flex-1">
                Search and browse live available items and quantities inside this store.
              </p>
              <button
                onClick={() => setShowManualCatalog(true)}
                className="w-full py-3.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white rounded-2xl font-bold flex items-center justify-center gap-2 text-sm shadow-lg"
              >
                <ShoppingCart className="w-4 h-4" /> Browse Inventory
              </button>
            </div>
          </div>
        </Motion.div>
      )}

      {showBarcode && currentShopId && (
        <BarcodeScannerModal shopId={currentShopId} onClose={() => setShowBarcode(false)} />
      )}
      {showSmartList && currentShopId && (
        <SmartListModal shopId={currentShopId} onClose={() => setShowSmartList(false)} />
      )}
      {showManualCatalog && currentShopId && (
        <ManualCatalogModal shopId={currentShopId} onClose={() => setShowManualCatalog(false)} />
      )}

      <CartDrawer
        customerEmail={auth.user?.email}
        onOrderPaid={() => setShowGatePass(true)}
      />

      <GatePassModal
        isOpen={showGatePass}
        onClose={() => setShowGatePass(false)}
        customerEmail={auth.user?.email}
      />

      {showHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-md" onClick={() => setShowHistory(false)} />
          <div className="glass-dark w-full max-w-lg max-h-[85vh] rounded-[2rem] overflow-hidden relative z-10 flex flex-col border border-slate-700">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-xl font-black text-white flex items-center gap-2">
                <History className="w-5 h-5 text-indigo-400" /> My Order History
              </h3>
              <button onClick={() => setShowHistory(false)} className="p-2 hover:bg-slate-800 rounded-xl text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-3 flex-1">
              {loadingHistory ? (
                <div className="py-12 flex justify-center">
                  <Loader2 className="w-7 h-7 animate-spin text-indigo-400" />
                </div>
              ) : ordersHistory.length === 0 ? (
                <p className="text-center text-slate-400 py-8 text-sm">No orders placed yet.</p>
              ) : (
                ordersHistory.map((ord) => (
                  <div
                    key={ord.orderIdString}
                    className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-indigo-300 text-sm">{ord.orderIdString}</span>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-800 text-slate-200">
                        {ord.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      {ord.shopName} • {new Date(ord.createdAt).toLocaleString()}
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs text-slate-300 truncate max-w-[65%]">
                        {ord.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                      </span>
                      <span className="font-black text-emerald-400">₹{ord.total}</span>
                    </div>
                    {['Pending', 'Accepted', 'Ready for Pickup'].includes(ord.status) && (
                      <button
                        onClick={() => {
                          setActiveOrderId(ord.orderIdString);
                          setShowHistory(false);
                          setShowGatePass(true);
                        }}
                        className="w-full mt-2 py-2 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 rounded-xl text-xs font-bold"
                      >
                        Open Gate Pass
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
