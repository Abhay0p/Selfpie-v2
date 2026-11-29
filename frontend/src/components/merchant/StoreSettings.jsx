import { useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { apiRequest, AUTH_STORAGE_KEYS } from '../../api/client';

export default function StoreSettings({ shopId, user }) {
  const [formData, setFormData] = useState({
    shopName: user?.shopName || '',
    upiId: user?.upiId || '',
    prepTime: user?.prepTime || 15,
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const handleUpdate = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess(false);
    try {
      const res = await apiRequest(`/api/settings/${shopId}`, {
        method: 'PUT',
        role: 'merchant',
        body: {
          shopName: formData.shopName,
          upiId: formData.upiId,
          prepTime: Number(formData.prepTime),
        },
      });
      if (res.data) {
        const stored = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEYS.merchant.user) || '{}');
        localStorage.setItem(
          AUTH_STORAGE_KEYS.merchant.user,
          JSON.stringify({ ...stored, ...res.data, id: res.data._id || stored.id })
        );
        window.dispatchEvent(new CustomEvent('selfpie:auth-changed', { detail: { role: 'merchant' } }));
      }
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(err.message || 'Failed to update store settings');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h2 className="text-3xl font-black text-white">Store Settings</h2>
        <p className="text-slate-400 text-sm">Configure store display name, UPI ID, and prep time estimate.</p>
      </div>

      <form
        onSubmit={handleUpdate}
        className="glass-dark p-6 sm:p-8 rounded-3xl border border-slate-700/60 space-y-5 relative"
      >
        {success && (
          <div className="bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> Store settings saved
          </div>
        )}

        {error && (
          <div className="bg-rose-900/40 border border-rose-500/30 text-rose-300 px-4 py-2.5 rounded-xl text-sm font-semibold">
            {error}
          </div>
        )}

        <div>
          <label className="text-xs font-bold text-indigo-300 uppercase tracking-wider mb-1.5 block">
            Shop Name
          </label>
          <input
            type="text"
            required
            value={formData.shopName}
            onChange={(e) => setFormData({ ...formData, shopName: e.target.value })}
            className="w-full px-4 py-3.5 bg-slate-900/70 border border-slate-700 rounded-xl text-white font-semibold outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-indigo-300 uppercase tracking-wider mb-1.5 block">
            Merchant UPI ID
          </label>
          <input
            type="text"
            placeholder="store@okbank"
            value={formData.upiId}
            onChange={(e) => setFormData({ ...formData, upiId: e.target.value })}
            className="w-full px-4 py-3.5 bg-slate-900/70 border border-slate-700 rounded-xl text-white font-semibold outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-indigo-300 uppercase tracking-wider mb-1.5 block">
            Default Preparation Time (Minutes)
          </label>
          <input
            type="number"
            min={1}
            required
            value={formData.prepTime}
            onChange={(e) => setFormData({ ...formData, prepTime: Number(e.target.value) })}
            className="w-full px-4 py-3.5 bg-slate-900/70 border border-slate-700 rounded-xl text-white font-semibold outline-none focus:border-indigo-500"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold rounded-2xl flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Save Settings'}
        </button>
      </form>
    </div>
  );
}
