import { useState, useEffect } from 'react';
import { Routes, Route, Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  PackageSearch,
  QrCode,
  LogOut,
  History,
  Settings,
  Printer,
  ChevronDown,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../hooks/useAuth';
import { useMerchantOrders } from '../../hooks/useMerchantOrders';
import MerchantAuth from './MerchantAuth';
import MerchantDashboard from './MerchantDashboard';
import InventoryManager from './InventoryManager';
import ExitGateScanner from './ExitGateScanner';
import OrderHistory from './OrderHistory';
import StoreSettings from './StoreSettings';

export default function MerchantLayout() {
  const auth = useAuth('merchant');
  const shopId = auth.user?.id;
  const { activeOrders, loading, refreshQueue, updateOrderStatus } = useMerchantOrders({
    token: auth.token,
    shopId,
  });
  const [entranceQrPayload, setEntranceQrPayload] = useState('');
  const [showMobileQr, setShowMobileQr] = useState(false);
  const location = useLocation();

  useEffect(() => {
    if (!auth.isAuthenticated || !shopId) return;
    apiRequest('/api/shops/entrance-qr', { role: 'merchant' })
      .then((res) => {
        if (res.data?.qrPayload) setEntranceQrPayload(res.data.qrPayload);
      })
      .catch(() => {
        setEntranceQrPayload(shopId);
      });
  }, [auth.isAuthenticated, shopId]);

  if (!auth.isAuthenticated) {
    return <MerchantAuth auth={auth} />;
  }

  const navItems = [
    { name: 'Live Queue', path: '/merchant', icon: LayoutDashboard },
    { name: 'Order History', path: '/merchant/history', icon: History },
    { name: 'Gate Scanner', path: '/merchant/exit', icon: QrCode },
    { name: 'Inventory DB', path: '/merchant/inventory', icon: PackageSearch },
    { name: 'Store Settings', path: '/merchant/settings', icon: Settings },
  ];

  return (
    <div className="flex flex-col lg:flex-row min-h-[calc(100dvh-7rem)] gap-4 lg:gap-6 pt-1 sm:pt-2">
      <aside className="w-full lg:w-72 glass-dark rounded-3xl lg:rounded-[2.5rem] flex flex-col shrink-0 overflow-hidden">
        <div className="px-4 sm:px-6 py-4 lg:pt-6 lg:pb-5 border-b border-white/10">
          <div className="flex items-center justify-between lg:flex-col lg:text-center gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-400">
                Merchant Store
              </p>
              <h2 className="text-base sm:text-lg font-black text-white truncate">
                {auth.user?.shopName}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => setShowMobileQr((prev) => !prev)}
              className="lg:hidden px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-bold text-indigo-300 flex items-center gap-1.5 shrink-0 min-h-[40px]"
            >
              <QrCode className="w-4 h-4" />
              <span>Entrance QR</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${showMobileQr ? 'rotate-180' : ''}`}
              />
            </button>
          </div>

          <div
            className={`${
              showMobileQr ? 'flex' : 'hidden'
            } lg:flex flex-col items-center text-center mt-4 space-y-2.5`}
          >
            <div className="mx-auto p-3 bg-white rounded-2xl w-fit shadow-lg">
              <QRCodeSVG value={entranceQrPayload || shopId} size={120} fgColor="#1e1b4b" />
            </div>
            <div className="flex items-center justify-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Entrance Check-In QR
              </span>
              <button
                type="button"
                onClick={() => window.print()}
                className="text-indigo-400 hover:text-indigo-300 p-1"
                title="Print Entrance QR"
              >
                <Printer className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="font-mono text-[10px] text-slate-500 break-all">{shopId}</p>
          </div>
        </div>

        <nav className="p-3 sm:p-4 flex lg:flex-col gap-2 overflow-x-auto">
          {navItems.map((item) => {
            const isActive =
              item.path === '/merchant'
                ? location.pathname === '/merchant' || location.pathname === '/merchant/'
                : location.pathname.startsWith(item.path);
            const Icon = item.icon;
            return (
              <Link
                key={item.name}
                to={item.path}
                className={`flex items-center gap-2.5 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-2xl font-bold text-xs sm:text-sm transition-all whitespace-nowrap min-h-[44px] ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30'
                    : 'text-slate-400 hover:bg-slate-800/80 hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.name}</span>
                {item.name === 'Live Queue' && activeOrders.length > 0 && (
                  <span className="ml-1 lg:ml-auto w-5 h-5 bg-rose-500 text-white rounded-full flex items-center justify-center text-xs">
                    {activeOrders.length}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="lg:mt-auto p-3 sm:p-4 border-t border-white/5">
          <button
            onClick={auth.logout}
            className="flex items-center justify-center lg:justify-start gap-2.5 text-rose-300 font-bold px-4 py-3 w-full rounded-2xl hover:bg-rose-900/30 border border-rose-500/20 lg:border-transparent hover:border-rose-500/30 text-sm min-h-[44px]"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      </aside>

      <main className="flex-1 glass-dark rounded-3xl lg:rounded-[2.5rem] p-4 sm:p-6 lg:p-8 overflow-x-hidden min-w-0">
        <Routes>
          <Route
            path="/"
            element={
              <MerchantDashboard
                shopId={shopId}
                activeOrders={activeOrders}
                loadingQueue={loading}
                onUpdateStatus={updateOrderStatus}
                onRefresh={refreshQueue}
              />
            }
          />
          <Route path="/history" element={<OrderHistory shopId={shopId} />} />
          <Route path="/exit" element={<ExitGateScanner />} />
          <Route path="/inventory" element={<InventoryManager shopId={shopId} />} />
          <Route path="/settings" element={<StoreSettings shopId={shopId} user={auth.user} />} />
        </Routes>
      </main>
    </div>
  );
}
