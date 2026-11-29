import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Loader2, Store } from 'lucide-react';
import { motion as Motion } from 'framer-motion';
import RoleGuardNotice from '../RoleGuardNotice';

export default function CustomerAuth({ auth }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState('login');

  if (auth.hasConflictingSession) {
    return (
      <RoleGuardNotice
        currentPortalRole="customer"
        conflictingRole={auth.conflictingRole}
        onClearConflict={auth.clearConflictingSession}
      />
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    await auth.authenticate({ mode, email, password });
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
          <Camera className="w-8 h-8" />
        </div>
        <h2 className="text-3xl font-black text-white text-center mb-2">
          {mode === 'login' ? 'Customer Login' : 'Join SelfpieBlink'}
        </h2>
        <p className="text-center text-slate-400 text-sm mb-6">
          Scan items, skip physical billing queues, and walk out seamlessly.
        </p>

        {auth.error && (
          <div className="bg-rose-900/30 text-rose-300 text-sm p-3 rounded-xl mb-4 font-semibold text-center border border-rose-500/30">
            {auth.error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full px-5 py-4 bg-slate-900/70 focus:bg-slate-800 rounded-2xl font-medium border border-slate-700 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/20 outline-none text-slate-100 placeholder-slate-500"
          />
          <input
            type="password"
            placeholder="Password (min 6 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            required
            className="w-full px-5 py-4 bg-slate-900/70 focus:bg-slate-800 rounded-2xl font-medium border border-slate-700 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/20 outline-none text-slate-100 placeholder-slate-500"
          />
          <Motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            type="submit"
            disabled={auth.isLoading}
            className="w-full py-4 bg-gradient-to-r from-indigo-500 to-purple-500 text-white font-bold rounded-2xl shadow-[0_4px_20px_rgba(99,102,241,0.4)] transition-all disabled:opacity-50"
          >
            {auth.isLoading ? (
              <Loader2 className="w-5 h-5 animate-spin mx-auto" />
            ) : mode === 'login' ? (
              'Login to Shop'
            ) : (
              'Create Customer Account'
            )}
          </Motion.button>
          <button
            type="button"
            onClick={() => {
              auth.setError('');
              setMode(mode === 'login' ? 'signup' : 'login');
            }}
            className="w-full text-center text-sm font-bold text-indigo-400 hover:text-indigo-300 pt-1"
          >
            {mode === 'login' ? 'Create a new account' : 'Already have an account? Login'}
          </button>
          <Link
            to="/merchant"
            className="mt-4 flex items-center justify-center gap-2 p-4 bg-slate-800/50 hover:bg-slate-800 rounded-2xl text-indigo-300 font-bold transition-all border border-slate-700/50"
          >
            <Store className="w-5 h-5" /> Switch to Merchant Portal
          </Link>
        </form>
      </Motion.div>
    </div>
  );
}
