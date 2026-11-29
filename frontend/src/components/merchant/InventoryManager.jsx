import { useState, useEffect, useCallback } from 'react';
import { Loader2, Edit, Trash2 } from 'lucide-react';
import { apiRequest } from '../../api/client';

export default function InventoryManager({ shopId }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({ name: '', price: '', stock: '', barcode: '' });
  const [editingId, setEditingId] = useState(null);

  const loadInventory = useCallback(async () => {
    const res = await apiRequest(`/api/inventory/${shopId}`, { role: 'merchant' });
    return res.data || [];
  }, [shopId]);

  const fetchInventory = useCallback(async () => {
    try {
      const data = await loadInventory();
      setItems(data);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load inventory');
    } finally {
      setLoading(false);
    }
  }, [loadInventory]);

  useEffect(() => {
    let cancelled = false;
    loadInventory()
      .then((data) => {
        if (!cancelled) {
          setItems(data);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Failed to load inventory');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadInventory]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const path = editingId ? `/api/inventory/${shopId}/${editingId}` : `/api/inventory/${shopId}`;
      const method = editingId ? 'PUT' : 'POST';
      await apiRequest(path, {
        method,
        role: 'merchant',
        body: {
          name: formData.name,
          price: Number(formData.price),
          stock: Number(formData.stock),
          barcode: formData.barcode,
        },
      });
      setFormData({ name: '', price: '', stock: '', barcode: '' });
      setEditingId(null);
      await fetchInventory();
    } catch (err) {
      setError(err.message || 'Failed to save item');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (itemId) => {
    if (!window.confirm('Delete this item from inventory?')) return;
    setError('');
    try {
      await apiRequest(`/api/inventory/${shopId}/${itemId}`, {
        method: 'DELETE',
        role: 'merchant',
      });
      await fetchInventory();
    } catch (err) {
      setError(err.message || 'Failed to delete item');
    }
  };

  const toggleStock = async (item) => {
    const newStock = item.stock > 0 ? 0 : 50;
    setError('');
    try {
      await apiRequest(`/api/inventory/${shopId}/${item._id}`, {
        method: 'PUT',
        role: 'merchant',
        body: { stock: newStock },
      });
      await fetchInventory();
    } catch (err) {
      setError(err.message || 'Failed to update stock');
    }
  };

  const startEdit = (item) => {
    setEditingId(item._id);
    setFormData({
      name: item.name,
      price: item.price,
      stock: item.stock,
      barcode: item.barcode || '',
    });
  };

  if (loading) {
    return (
      <div className="p-12 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-black text-white">Inventory Catalog</h2>
        <p className="text-slate-400 text-sm">Changes broadcast live to shoppers in your store.</p>
      </div>

      {error && (
        <div className="bg-rose-900/40 border border-rose-500/30 text-rose-300 p-3 rounded-xl text-sm font-semibold">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="glass-dark p-4 sm:p-6 rounded-3xl border border-slate-700/60 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-12 gap-3 sm:gap-4 items-end"
      >
        <div className="col-span-2 sm:col-span-4 lg:col-span-4">
          <label className="text-xs font-bold text-indigo-300 uppercase tracking-wider mb-1.5 block">
            Product Name
          </label>
          <input
            type="text"
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full px-4 py-3 bg-slate-900/70 rounded-xl border border-slate-700 text-white outline-none focus:border-indigo-500 text-sm min-h-[44px]"
          />
        </div>
        <div className="col-span-1 sm:col-span-2 lg:col-span-2">
          <label className="text-xs font-bold text-indigo-300 uppercase tracking-wider mb-1.5 block">
            Price (₹)
          </label>
          <input
            type="number"
            required
            min={0}
            step="0.01"
            value={formData.price}
            onChange={(e) => setFormData({ ...formData, price: e.target.value })}
            className="w-full px-4 py-3 bg-slate-900/70 rounded-xl border border-slate-700 text-white outline-none focus:border-indigo-500 text-sm min-h-[44px]"
          />
        </div>
        <div className="col-span-1 sm:col-span-2 lg:col-span-2">
          <label className="text-xs font-bold text-indigo-300 uppercase tracking-wider mb-1.5 block">
            Stock
          </label>
          <input
            type="number"
            required
            min={0}
            value={formData.stock}
            onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
            className="w-full px-4 py-3 bg-slate-900/70 rounded-xl border border-slate-700 text-white outline-none focus:border-indigo-500 text-sm min-h-[44px]"
          />
        </div>
        <div className="col-span-2 sm:col-span-2 lg:col-span-2">
          <label className="text-xs font-bold text-indigo-300 uppercase tracking-wider mb-1.5 block">
            Barcode (Optional)
          </label>
          <input
            type="text"
            value={formData.barcode}
            onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
            className="w-full px-4 py-3 bg-slate-900/70 rounded-xl border border-slate-700 text-white outline-none focus:border-indigo-500 text-sm min-h-[44px]"
          />
        </div>
        <div className="col-span-2 sm:col-span-2 lg:col-span-2 flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="flex-1 px-4 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold rounded-xl text-sm disabled:opacity-50 min-h-[44px]"
          >
            {editingId ? 'Update' : 'Add Item'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setFormData({ name: '', price: '', stock: '', barcode: '' });
              }}
              className="px-3 py-3 bg-slate-800 text-slate-300 font-bold rounded-xl text-sm min-h-[44px]"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {/* Mobile card list */}
      <div className="space-y-3 sm:hidden">
        {items.map((item) => (
          <div
            key={item._id}
            className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold text-white truncate">{item.name}</p>
                <p className="text-[11px] text-slate-500 font-mono mt-0.5 truncate">
                  {item.barcode || 'No barcode'}
                </p>
              </div>
              <span className="font-black text-emerald-400 text-lg shrink-0">₹{item.price}</span>
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                onClick={() => toggleStock(item)}
                className={`px-3.5 py-2 rounded-xl font-bold text-xs border transition min-h-[40px] ${
                  item.stock > 0
                    ? 'bg-emerald-950/50 text-emerald-300 border-emerald-500/30'
                    : 'bg-rose-950/50 text-rose-300 border-rose-500/30'
                }`}
              >
                {item.stock > 0 ? `In Stock (${item.stock})` : 'Out of Stock'}
              </button>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => startEdit(item)}
                  className="p-2.5 bg-indigo-900/30 text-indigo-300 rounded-xl border border-indigo-500/30 min-h-[40px] min-w-[40px] flex items-center justify-center"
                >
                  <Edit className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(item._id)}
                  className="p-2.5 bg-rose-900/30 text-rose-300 rounded-xl border border-rose-500/30 min-h-[40px] min-w-[40px] flex items-center justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
        {items.length === 0 && (
          <div className="p-8 text-center text-slate-500 font-semibold text-sm bg-slate-900/70 rounded-2xl border border-slate-800">
            No products in inventory yet. Add your first item above.
          </div>
        )}
      </div>

      {/* Desktop table */}
      <div className="hidden sm:block bg-slate-900/80 rounded-3xl border border-slate-800 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-indigo-950/40 text-indigo-300 font-black uppercase text-[11px] tracking-wider border-b border-indigo-500/20">
              <th className="p-4">Product</th>
              <th className="p-4">Price</th>
              <th className="p-4 text-center">Stock Toggle</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item._id} className="border-t border-slate-800 hover:bg-slate-800/40">
                <td className="p-4">
                  <div className="font-bold text-white">{item.name}</div>
                  <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                    {item.barcode || 'No barcode'}
                  </div>
                </td>
                <td className="p-4 font-black text-emerald-400">₹{item.price}</td>
                <td className="p-4 text-center">
                  <button
                    onClick={() => toggleStock(item)}
                    className={`px-3.5 py-1.5 rounded-xl font-bold text-xs border transition ${
                      item.stock > 0
                        ? 'bg-emerald-950/50 text-emerald-300 border-emerald-500/30 hover:bg-rose-950/40 hover:text-rose-300'
                        : 'bg-rose-950/50 text-rose-300 border-rose-500/30 hover:bg-emerald-950/40 hover:text-emerald-300'
                    }`}
                  >
                    {item.stock > 0 ? `In Stock (${item.stock})` : 'Out of Stock'}
                  </button>
                </td>
                <td className="p-4 text-right space-x-2">
                  <button
                    onClick={() => startEdit(item)}
                    className="p-2 bg-indigo-900/30 text-indigo-300 rounded-lg border border-indigo-500/30 hover:bg-indigo-800/40"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(item._id)}
                    className="p-2 bg-rose-900/30 text-rose-300 rounded-lg border border-rose-500/30 hover:bg-rose-800/40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={4} className="p-8 text-center text-slate-500 font-semibold text-sm">
                  No products in inventory yet. Add your first item above.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
