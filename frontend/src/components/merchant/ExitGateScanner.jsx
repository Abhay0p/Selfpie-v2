import { useState } from 'react';
import { QrCode, ShieldCheck, ShieldAlert, Loader2 } from 'lucide-react';
import QrScanner from '../common/QrScanner';
import { apiRequest } from '../../api/client';

export default function ExitGateScanner() {
  const [isScanning, setIsScanning] = useState(true);
  const [manualOrderId, setManualOrderId] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const validateExit = async ({ gatePassToken, orderIdString }) => {
    setIsScanning(false);
    setLoading(true);
    setResult(null);

    try {
      const res = await apiRequest('/api/orders/exit-validate', {
        method: 'POST',
        role: 'merchant',
        body: gatePassToken ? { gatePassToken } : { orderIdString },
      });
      setResult({ success: true, message: res.message, order: res.data });
    } catch (err) {
      setResult({
        success: false,
        message: err.message || 'Gate pass validation failed.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleQrScan = (decodedText) => {
    const trimmed = String(decodedText || '').trim();
    if (!trimmed) return;
    if (trimmed.startsWith('ORD-')) {
      validateExit({ orderIdString: trimmed });
    } else {
      validateExit({ gatePassToken: trimmed });
    }
  };

  return (
    <div className="max-w-lg mx-auto py-2 sm:py-4 space-y-5 text-center">
      <div>
        <h2 className="text-2xl sm:text-3xl font-black text-white">Gatekeeper Exit Scanner</h2>
        <p className="text-slate-400 text-xs sm:text-sm mt-1">
          Scan the customer&apos;s cryptographic Gate Pass QR or enter their Order ID manually.
        </p>
      </div>

      {isScanning ? (
        <div className="glass-dark p-3 sm:p-4 rounded-[2rem] border border-slate-700/70 max-w-[280px] sm:max-w-sm mx-auto">
          <QrScanner
            active={isScanning}
            qrbox={{ width: 210, height: 210 }}
            onScan={handleQrScan}
            className="w-full aspect-square"
          />
        </div>
      ) : (
        <button
          onClick={() => {
            setResult(null);
            setIsScanning(true);
          }}
          className="px-6 py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-2xl font-bold inline-flex items-center gap-2 shadow-lg min-h-[44px]"
        >
          <QrCode className="w-5 h-5" /> Scan Next Gate Pass
        </button>
      )}

      {loading && (
        <div className="flex items-center justify-center gap-2 text-indigo-300 font-semibold text-sm">
          <Loader2 className="w-5 h-5 animate-spin" /> Verifying cryptographic pass...
        </div>
      )}

      {result && (
        <div
          className={`p-5 rounded-3xl border text-left space-y-2 ${
            result.success
              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
              : 'bg-rose-950/50 border-rose-500/40 text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2 font-black text-base sm:text-lg">
            {result.success ? (
              <>
                <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0" /> Valid Exit Pass
              </>
            ) : (
              <>
                <ShieldAlert className="w-6 h-6 text-rose-400 shrink-0" /> Exit Rejected
              </>
            )}
          </div>
          <p className="text-sm font-semibold">{result.message}</p>
          {result.order?.items && (
            <p className="text-xs opacity-80 pt-1 break-words">
              Items: {result.order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')} (₹{result.order.total})
            </p>
          )}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (manualOrderId.trim()) {
            validateExit({ orderIdString: manualOrderId.trim().toUpperCase() });
          }
        }}
        className="glass-dark p-4 sm:p-5 rounded-3xl border border-slate-800 space-y-3 text-left"
      >
        <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
          Manual Fallback Lookup (Order ID)
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            placeholder="e.g. ORD-7K9M2P"
            value={manualOrderId}
            onChange={(e) => setManualOrderId(e.target.value)}
            className="flex-1 px-4 py-3 bg-slate-900/70 border border-slate-700 rounded-xl text-white font-mono text-sm uppercase outline-none focus:border-indigo-500 min-h-[44px]"
          />
          <button
            type="submit"
            disabled={loading || !manualOrderId.trim()}
            className="px-5 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-sm disabled:opacity-50 min-h-[44px]"
          >
            Verify
          </button>
        </div>
      </form>
    </div>
  );
}
