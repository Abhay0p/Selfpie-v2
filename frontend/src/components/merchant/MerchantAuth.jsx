import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutDashboard, Loader2 } from 'lucide-react';
import { motion as Motion } from 'framer-motion';
import RoleGuardNotice from '../RoleGuardNotice';

export default function MerchantAuth({ auth }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [shopName, setShopName] = useState('');
  const [upiId, setUpiId] = useState('');
  const [prepTime, setPrepTime] = useState(15);
  const [mode, setMode] = useState('login');

  if (auth.hasConflictingSession) {
    return (
      <RoleGuardNotice
        currentPortalRole="merchant"
        conflictingRole={auth.conflictingRole}
        onClearConflict={auth.clearConflictingSession}
      />
    );
  }

  const submitWithLocation = async (location) => {
    await auth.authenticate({
      mode,
      email,
      password,
      shopName: shopName || 'My Grocery Store',
      upiId,
      prepTime: Number(prepTime) || 15,
      location,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => submitWithLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => submitWithLocation(null),
        { timeout: 5000 }
      );
      return;
    }
    await submitWithLocation(null);
  };

  return (
    <div className="flex min-h-[calc(100vh-6rem)] items-center justify-center p-4">
      <Motion.div
        initial={{ opacity: 0, y: 20, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4 }}
        className="glass-dark p-6 sm:p-10 rounded-[2.5rem] w-full max-w-md"
      >
        <div className="w-16 h-16 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center mb-6 shadow-[0_0_20px_rgba(99,102,241,0.5)] text-white mx-auto">
          <LayoutDashboard className="w-8 h-8" />
        </div>
        <h2 className="text-3xl font-black text-white text-center mb-2">
          {mode === 'login' ? 'Merchant Login' : 'Register Store'}
        </h2>
        <p className="text-center text-slate-400 text-sm mb-6">
          Manage your inventory, live queue, and exit verification.
        </p>

        {auth.error && (
          <div className="bg-rose-900/30 text-rose-300 text-sm p-3 rounded-xl mb-4 font-semibold text-center border border-rose-500/30">
            {auth.error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            placeholder="Merchant Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full px-5 py-4 bg-slate-900/70 focus:bg-slate-800 border border-slate-700 text-white rounded-2xl font-medium outline-none focus:border-indigo-500"
          />
          <input
            type="password"
            placeholder="Password (min 6 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            required
            className="w-full px-5 py-4 bg-slate-900/70 focus:bg-slate-800 border border-slate-700 text-white rounded-2xl font-medium outline-none focus:border-indigo-500"
          />

          {mode === 'signup' && (
            <div className="space-y-4">
              <input
                type="text"
                placeholder="Store Name"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                required
                className="w-full px-5 py-4 bg-slate-900/70 focus:bg-slate-800 border border-slate-700 text-white rounded-2xl font-medium outline-none focus:border-indigo-500"
              />
              <input
                type="text"
                placeholder="UPI ID (e.g. store@okbank)"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                className="w-full px-5 py-4 bg-slate-900/70 focus:bg-slate-800 border border-slate-700 text-white rounded-2xl font-medium outline-none focus:border-indigo-500"
              />
              <input
                type="number"
                min={1}
                placeholder="Preparation Time (mins)"
                value={prepTime}
                onChange={(e) => setPrepTime(Number(e.target.value))}
                className="w-full px-5 py-4 bg-slate-900/70 focus:bg-slate-800 border border-slate-700 text-white rounded-2xl font-medium outline-none focus:border-indigo-500"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={auth.isLoading}
            className="w-full py-4 bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-600 hover:to-purple-600 text-white font-bold rounded-2xl shadow-lg disabled:opacity-50"
          >
            {auth.isLoading ? (
              <Loader2 className="w-5 h-5 animate-spin mx-auto" />
            ) : mode === 'login' ? (
              'Login to Dashboard'
            ) : (
              'Register Store'
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              auth.setError('');
              setMode(mode === 'login' ? 'signup' : 'login');
            }}
            className="w-full text-center text-sm font-bold text-indigo-400 hover:text-indigo-300 pt-1"
          >
            {mode === 'login' ? 'Register a new store' : 'Already registered? Login'}
          </button>

          <Link
            to="/"
            className="mt-4 flex items-center justify-center p-4 bg-slate-800/50 hover:bg-slate-800 border border-slate-700/50 rounded-2xl text-indigo-300 font-bold transition-all"
          >
            Switch to Customer App
          </Link>
        </form>
      </Motion.div>
    </div>
  );
}
