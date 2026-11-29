import { Link, useLocation } from 'react-router-dom';
import { Sparkles, Store } from 'lucide-react';

export default function Navbar() {
  const location = useLocation();
  const isMerchant = location.pathname.startsWith('/merchant');

  return (
    <nav className="sticky top-0 z-40 backdrop-blur-md bg-slate-900/70 border-b border-slate-800 shadow-sm">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-3 flex justify-between items-center gap-2">
        <Link
          to="/"
          className="text-lg sm:text-2xl font-black bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent tracking-tighter flex items-center gap-2 shrink-0"
        >
          <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center text-white shadow-md">
            <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </span>
          SelfpieBlink
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            to="/"
            className={`font-semibold px-3 sm:px-4 py-2 rounded-full transition-all text-xs sm:text-sm min-h-[38px] flex items-center ${
              !isMerchant
                ? 'bg-slate-800 text-indigo-300 border border-indigo-500/40'
                : 'text-slate-300 hover:text-indigo-400'
            }`}
          >
            Customer
          </Link>
          <Link
            to="/merchant"
            className={`font-semibold px-3 sm:px-4 py-2 rounded-full transition-all text-xs sm:text-sm min-h-[38px] flex items-center gap-1.5 whitespace-nowrap ${
              isMerchant
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30'
                : 'bg-indigo-600/90 text-white hover:bg-indigo-600'
            }`}
          >
            <Store className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span>Merchant</span>
            <span className="hidden sm:inline">Portal</span>
          </Link>
        </div>
      </div>
    </nav>
  );
}
