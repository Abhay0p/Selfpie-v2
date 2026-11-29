import { useState } from 'react';
import { QrCode, Store, ChevronRight, X, Loader2 } from 'lucide-react';
import QrScanner from '../common/QrScanner';
import { apiRequest } from '../../api/client';

export default function StoreCheckInModal({ onClose, onCheckedIn }) {
  const [manualId, setManualId] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCheckIn = async (payload) => {
    setLoading(true);
    setError('');
    try {
      const body = String(payload).startsWith('selfpie://')
        ? { qrPayload: payload }
        : { shopId: String(payload).trim() };
      const res = await apiRequest('/api/shops/check-in', {
        method: 'POST',
        role: 'customer',
        body,
      });
      onCheckedIn(res.data.shop);
    } catch (err) {
      setError(err.message || 'Store check-in failed.');
      setIsScanning(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-md" onClick={onClose} />
      <div className="glass-dark w-full max-w-md rounded-[2.5rem] p-8 text-center relative z-10 border border-indigo-500/20">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 bg-slate-800/70 hover:bg-slate-700 rounded-full text-slate-300"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="w-16 h-16 bg-indigo-500/20 border border-indigo-500/30 rounded-full flex items-center justify-center mx-auto mb-5">
          <QrCode className="w-8 h-8 text-indigo-400" />
        </div>
        <h2 className="text-2xl font-black text-white mb-2">Store Check-In</h2>
        <p className="text-slate-400 text-sm mb-6">
          Scan the entrance QR code or enter the Store ID to lock in live prices and inventory.
        </p>

        {error && (
          <div className="bg-rose-900/40 border border-rose-500/30 text-rose-300 p-3 rounded-xl text-sm font-semibold mb-4">
            {error}
          </div>
        )}

        {isScanning ? (
          <div className="mb-6 space-y-3">
            <QrScanner
              active={isScanning}
              onScan={(text) => {
                setIsScanning(false);
                handleCheckIn(text);
              }}
            />
            <button
              onClick={() => setIsScanning(false)}
              className="w-full py-3 bg-rose-900/30 text-rose-300 border border-rose-500/30 font-bold rounded-xl"
            >
              Cancel Scan
            </button>
          </div>
        ) : (
          <button
            onClick={() => {
              setError('');
              setIsScanning(true);
            }}
            disabled={loading}
            className="w-full py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-2xl font-bold shadow-lg flex items-center justify-center gap-2 mb-5 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <QrCode className="w-5 h-5" />}
            Scan Entrance QR
          </button>
        )}

        <div className="flex items-center gap-3 text-slate-500 font-bold text-xs uppercase my-4">
          <div className="flex-1 h-px bg-slate-800" /> OR <div className="flex-1 h-px bg-slate-800" />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (manualId.trim()) handleCheckIn(manualId);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            placeholder="Paste Store ID"
            value={manualId}
            onChange={(e) => setManualId(e.target.value)}
            className="flex-1 px-4 py-3 bg-slate-900/70 border border-slate-700 rounded-xl text-slate-100 placeholder-slate-500 focus:border-indigo-500 outline-none text-sm"
          />
          <button
            type="submit"
            disabled={loading || !manualId.trim()}
            className="px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold disabled:opacity-50 flex items-center justify-center"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </form>

        <div className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Store className="w-3.5 h-3.5" /> Cryptographically verified store entry
        </div>
      </div>
    </div>
  );
}
