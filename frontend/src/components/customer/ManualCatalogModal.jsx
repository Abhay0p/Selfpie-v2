import { useState, useEffect, useCallback } from 'react';
import { X, Search, Loader2, Plus, Minus, ShoppingCart } from 'lucide-react';
import { apiRequest, getStoredToken } from '../../api/client';
import { useCartStore } from '../../store/useCartStore';
import { useSocket } from '../../hooks/useSocket';

export default function ManualCatalogModal({ onClose, shopId }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState('');
  const { cartItems, addToCart, updateQuantity } = useCartStore();
  const token = getStoredToken('customer');

  const fetchInventory = useCallback(async () => {
    const res = await apiRequest(`/api/inventory/${shopId}`, { role: 'customer' });
    return res.data || [];
  }, [shopId]);

  useEffect(() => {
    let cancelled = false;
    fetchInventory()
      .then((data) => {
        if (!cancelled) {
          setItems(data);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Failed to load store catalog');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchInventory]);

  const refreshInventory = useCallback(() => {
    fetchInventory()
      .then((data) => {
        setItems(data);
        setError('');
      })
      .catch(() => {});
  }, [fetchInventory]);

  useSocket({
    token,
    enabled: Boolean(token && shopId),
    rooms: [{ type: 'shop', id: shopId }],
    onConnect: refreshInventory,
    events: {
      inventory_refresh: refreshInventory,
    },
  });

  const filteredItems = items.filter((item) =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-md z-50 flex items-end sm:items-center justify-center p-0 sm:p-6">
      <div className="glass-dark w-full max-w-2xl h-[88dvh] sm:h-[85dvh] rounded-t-[2rem] sm:rounded-[2rem] flex flex-col overflow-hidden border border-slate-700/60">
        <div className="px-6 py-5 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-xl font-black text-white flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-indigo-400" />
            Store Catalog
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-800 bg-slate-900/40">
          <div className="relative">
            <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search groceries, staples, snacks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-900/80 border border-slate-700 rounded-xl py-3 pl-12 pr-4 text-white font-medium placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="h-full flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
              <p className="text-slate-400 text-sm">Loading live inventory...</p>
            </div>
          ) : error ? (
            <div className="text-center p-8 text-rose-300 font-semibold">{error}</div>
          ) : filteredItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-8">
              <Search className="w-8 h-8 text-slate-600 mb-3" />
              <p className="text-white font-bold text-lg">No items found</p>
              <p className="text-slate-400 text-sm">Try another keyword.</p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {filteredItems.map((item) => {
                const cartEntry = cartItems.find((c) => c.itemId === item._id);
                const quantity = cartEntry ? cartEntry.quantity : 0;
                const outOfStock = item.stock < 1;

                return (
                  <div
                    key={item._id}
                    className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <h3 className="font-bold text-white truncate" title={item.name}>
                        {item.name}
                      </h3>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-emerald-400 font-bold text-sm">₹{item.price}</span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                            outOfStock
                              ? 'bg-rose-900/40 text-rose-300'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {outOfStock ? 'Out of stock' : `${item.stock} left`}
                        </span>
                      </div>
                    </div>

                    {quantity > 0 ? (
                      <div className="flex items-center gap-2 bg-slate-800 px-2 py-1 rounded-xl border border-indigo-500/30">
                        <button
                          onClick={() => updateQuantity(item._id, quantity - 1)}
                          className="w-7 h-7 flex items-center justify-center text-slate-300 hover:text-white"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-4 text-center text-sm font-bold text-white">{quantity}</span>
                        <button
                          onClick={() => updateQuantity(item._id, quantity + 1)}
                          disabled={quantity >= item.stock}
                          className="w-7 h-7 flex items-center justify-center text-indigo-400 hover:text-indigo-300 disabled:opacity-40"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() =>
                          addToCart({
                            itemId: item._id,
                            name: item.name,
                            price: item.price,
                            stock: item.stock,
                            quantity: 1,
                          })
                        }
                        disabled={outOfStock}
                        className={`p-2.5 rounded-xl transition ${
                          outOfStock
                            ? 'bg-slate-800 text-slate-600 cursor-not-allowed'
                            : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                        }`}
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
