import { useState } from 'react';
import { Camera, X, Loader2, ShoppingBag } from 'lucide-react';
import QrScanner from '../common/QrScanner';
import { apiRequest } from '../../api/client';
import { useCartStore } from '../../store/useCartStore';

export default function BarcodeScannerModal({ onClose, shopId }) {
  const [isScanning, setIsScanning] = useState(true);
  const [scannedItem, setScannedItem] = useState(null);
  const [manualCode, setManualCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const addToCart = useCartStore((state) => state.addToCart);

  const lookupBarcode = async (code) => {
    const clean = String(code || '').trim();
    if (!clean) return;
    setIsScanning(false);
    setLoading(true);
    setError('');
    setScannedItem(null);

    try {
      const res = await apiRequest(`/api/inventory/scan/${shopId}/${encodeURIComponent(clean)}`, {
        role: 'customer',
      });
      setScannedItem(res.data);
    } catch (err) {
      setError(err.message || 'Item not found in store database.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    if (!scannedItem) return;
    addToCart({
      itemId: scannedItem._id,
      name: scannedItem.name,
      price: scannedItem.price,
      stock: scannedItem.stock,
      quantity: 1,
    });
    setScannedItem(null);
    setError('');
    setIsScanning(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-md" onClick={onClose} />
      <div className="glass-dark w-full max-w-md rounded-[2rem] overflow-hidden relative z-10 border border-slate-700/60">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-20 p-2 bg-slate-900/80 hover:bg-slate-800 rounded-full text-slate-300 border border-slate-700"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="bg-slate-950 p-3 sm:p-4">
          {isScanning ? (
            <div className="max-w-[280px] sm:max-w-sm mx-auto">
              <QrScanner
                active={isScanning}
                qrbox={{ width: 220, height: 130 }}
                onScan={lookupBarcode}
                className="w-full aspect-[4/3]"
              />
            </div>
          ) : (
            <div className="aspect-[4/3] rounded-2xl bg-slate-900 flex items-center justify-center">
              {loading ? (
                <Loader2 className="w-10 h-10 animate-spin text-indigo-400" />
              ) : (
                <Camera className="w-10 h-10 text-slate-600" />
              )}
            </div>
          )}
        </div>

        <div className="p-6 space-y-4">
          {!scannedItem && !loading && !error && (
            <div className="text-center">
              <h3 className="font-bold text-white text-lg">Point at a Product Barcode</h3>
              <p className="text-slate-400 text-xs mt-1">
                Supports physical barcodes or store item QR tags.
              </p>
            </div>
          )}

          {error && (
            <div className="text-center space-y-3">
              <div className="bg-rose-900/40 border border-rose-500/30 text-rose-300 p-3 rounded-xl text-sm font-semibold">
                {error}
              </div>
              <button
                onClick={() => {
                  setError('');
                  setIsScanning(true);
                }}
                className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl text-sm"
              >
                Scan Again
              </button>
            </div>
          )}

          {scannedItem && !loading && (
            <div className="space-y-4">
              <div className="bg-slate-900/80 border border-slate-700 p-4 rounded-2xl text-center">
                <h3 className="font-black text-xl text-white">{scannedItem.name}</h3>
                <div className="text-2xl font-black text-emerald-400 mt-1">₹{scannedItem.price}</div>
                <span className="text-xs font-bold text-slate-400 bg-slate-800 px-3 py-1 rounded-full inline-block mt-2">
                  {scannedItem.stock} left in stock
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setScannedItem(null);
                    setIsScanning(true);
                  }}
                  className="px-4 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-bold text-sm"
                >
                  Rescan
                </button>
                <button
                  onClick={handleAdd}
                  className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold flex items-center justify-center gap-2 text-sm shadow-lg"
                >
                  <ShoppingBag className="w-4 h-4" /> Add to Cart
                </button>
              </div>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              lookupBarcode(manualCode);
            }}
            className="flex gap-2 pt-2 border-t border-slate-800"
          >
            <input
              type="text"
              placeholder="Or enter barcode manually..."
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              className="flex-1 px-3 py-2.5 bg-slate-900/70 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:border-indigo-500 outline-none"
            />
            <button
              type="submit"
              disabled={loading || !manualCode.trim()}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-bold disabled:opacity-50"
            >
              Lookup
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
