import { useState, useEffect, useCallback } from 'react';
import { Camera, MapPin, Store, Loader2, RefreshCw } from 'lucide-react';
import { motion as Motion } from 'framer-motion';
import { apiRequest } from '../../api/client';
import StoreCheckInModal from './StoreCheckInModal';

export default function StoreDiscovery({ onSelectShop }) {
  const [shops, setShops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [gpsStatus, setGpsStatus] = useState('detecting');
  const [error, setError] = useState('');
  const [showQrModal, setShowQrModal] = useState(false);

  const fetchShops = useCallback(async (coords = null) => {
    const query = coords ? `?lat=${coords.lat}&lng=${coords.lng}` : '';
    const res = await apiRequest(`/api/shops/nearby${query}`, { role: 'customer' });
    return res.data || [];
  }, []);

  const handleRefresh = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchShops(null);
      setShops(data);
    } catch (err) {
      setError(err.message || 'Failed to load stores');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const loadInitial = (coords, nextStatus) => {
      fetchShops(coords)
        .then((data) => {
          if (!cancelled) {
            setShops(data);
            setGpsStatus(nextStatus);
            setError('');
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setError(err.message || 'Failed to load stores');
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    };

    if (!navigator.geolocation) {
      loadInitial(null, 'fallback');
      return () => {
        cancelled = true;
      };
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => loadInitial({ lat: pos.coords.latitude, lng: pos.coords.longitude }, 'active'),
      () => loadInitial(null, 'fallback'),
      { timeout: 6000 }
    );

    return () => {
      cancelled = true;
    };
  }, [fetchShops]);

  return (
    <div className="py-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h2 className="text-3xl font-black text-white">Nearby Stores</h2>
          <p className="text-indigo-300 text-sm font-medium mt-1">
            {gpsStatus === 'active'
              ? 'Sorted by GPS distance'
              : gpsStatus === 'fallback'
                ? 'GPS unavailable — showing all registered stores'
                : 'Detecting your location...'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleRefresh}
            className="bg-slate-800/80 text-slate-300 px-3 py-2.5 rounded-xl flex items-center gap-1.5 hover:bg-slate-700 border border-slate-700 text-sm font-semibold"
          >
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
          <button
            onClick={() => setShowQrModal(true)}
            className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2.5 font-bold rounded-xl flex items-center gap-2 shadow-lg shadow-indigo-500/20 text-sm"
          >
            <Camera className="w-4 h-4" /> Scan Entrance QR
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-900/30 border border-rose-500/30 text-rose-300 p-4 rounded-2xl mb-6 text-sm font-semibold">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center p-12">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
        </div>
      ) : shops.length === 0 ? (
        <div className="glass-dark rounded-3xl p-10 text-center text-slate-400 font-semibold">
          No merchant stores found yet. Ask a merchant to register or scan an entrance QR code.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {shops.map((shop) => (
            <Motion.button
              type="button"
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              key={shop._id}
              onClick={() => onSelectShop(shop)}
              className="glass-dark p-6 rounded-3xl text-left flex justify-between items-center group hover:bg-slate-800/80 transition-colors w-full"
            >
              <div>
                <h3 className="text-xl font-bold text-white">{shop.shopName}</h3>
                <p className="text-emerald-400 text-sm font-semibold flex items-center mt-1.5">
                  <MapPin className="w-3.5 h-3.5 mr-1 shrink-0" />
                  {shop.distanceKm !== undefined && shop.distanceKm < 9000
                    ? shop.distanceKm < 1
                      ? `${Math.round(shop.distanceKm * 1000)}m away`
                      : `${shop.distanceKm.toFixed(1)}km away`
                    : `Est. prep ${shop.prepTime || 15} mins`}
                </p>
              </div>
              <div className="w-12 h-12 bg-slate-800 group-hover:bg-indigo-500/20 text-slate-400 group-hover:text-indigo-400 rounded-2xl flex items-center justify-center border border-slate-700 transition-colors">
                <Store className="w-5 h-5" />
              </div>
            </Motion.button>
          ))}
        </div>
      )}

      {showQrModal && (
        <StoreCheckInModal
          onClose={() => setShowQrModal(false)}
          onCheckedIn={(shop) => {
            setShowQrModal(false);
            onSelectShop(shop);
          }}
        />
      )}
    </div>
  );
}
