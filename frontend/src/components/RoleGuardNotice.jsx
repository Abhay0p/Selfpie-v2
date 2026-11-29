import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';

export default function RoleGuardNotice({ currentPortalRole, conflictingRole, onClearConflict }) {
  const isTryingCustomer = currentPortalRole === 'customer';
  const returnPath = isTryingCustomer ? '/merchant' : '/';
  const activeLabel = conflictingRole === 'merchant' ? 'Merchant' : 'Customer';
  const targetLabel = isTryingCustomer ? 'Shopping interface' : 'Merchant dashboard';

  return (
    <div className="flex flex-col items-center justify-center min-h-[75vh] text-center p-6">
      <div className="glass-dark p-8 sm:p-10 rounded-[2.5rem] max-w-md w-full border border-amber-500/30">
        <AlertTriangle className="w-16 h-16 text-amber-400 mb-4 mx-auto" />
        <h2 className="text-2xl font-black text-white mb-2">Active {activeLabel} Session</h2>
        <p className="text-slate-400 mb-8 text-sm leading-relaxed">
          You are currently signed in as a {activeLabel}. Log out of that session before opening the {targetLabel} to keep roles cleanly isolated.
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <Link
            to={returnPath}
            className="flex-1 px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold transition text-sm"
          >
            Return to {activeLabel}
          </Link>
          <button
            onClick={onClearConflict}
            className="flex-1 px-5 py-3 bg-rose-900/40 hover:bg-rose-900/60 text-rose-300 border border-rose-500/30 rounded-xl font-bold transition text-sm"
          >
            Logout {activeLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
