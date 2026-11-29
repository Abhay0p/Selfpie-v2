import { useState, useEffect, useMemo } from 'react';
import {
  Camera,
  Upload,
  X,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Plus,
  Minus,
  Search,
  ShoppingCart,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useCartStore } from '../../store/useCartStore';

export default function SmartListModal({ onClose, shopId }) {
  const [file, setFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [quantities, setQuantities] = useState({});

  const [catalog, setCatalog] = useState([]);
  const [activeSwapIndex, setActiveSwapIndex] = useState(null);
  const [swapQuery, setSwapQuery] = useState('');

  const addToCart = useCartStore((state) => state.addToCart);

  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const loadCatalog = async () => {
    if (catalog.length > 0) return;
    try {
      const res = await apiRequest(`/api/inventory/${shopId}`, { role: 'customer' });
      setCatalog(res.data || []);
    } catch {
      // Optional inline search catalog
    }
  };

  const handleAnalyze = async () => {
    if (!file) return;
    setIsProcessing(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('listImage', file);
      const res = await apiRequest(`/api/ai-match/${shopId}`, {
        method: 'POST',
        role: 'customer',
        body: formData,
      });

      const matched = res.data?.matched || [];
      const unmatched = res.data?.unmatched || [];

      const initialSelected = new Set(matched.map((m) => m.matchedId));
      const initialQuantities = {};
      matched.forEach((m) => {
        initialQuantities[m.matchedId] = m.requestedQuantity || 1;
      });

      setSelectedIds(initialSelected);
      setQuantities(initialQuantities);
      setResult({ matched, unmatched });

      if (unmatched.length > 0) {
        loadCatalog();
      }
    } catch (err) {
      setError(err.message || 'AI engine failed to process this list.');
    } finally {
      setIsProcessing(false);
    }
  };

  const toggleItem = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const adjustQty = (id, delta, maxStock) => {
    setQuantities((prev) => {
      const current = prev[id] || 1;
      const next = Math.max(1, Math.min(maxStock || 99, current + delta));
      return { ...prev, [id]: next };
    });
  };

  const handleAddMatched = () => {
    if (!result) return;
    for (const item of result.matched) {
      if (selectedIds.has(item.matchedId)) {
        addToCart({
          itemId: item.matchedId,
          name: item.name,
          price: item.price,
          stock: item.stock,
          quantity: quantities[item.matchedId] || 1,
        });
      }
    }
    onClose();
  };

  const handleSwapAdd = (catalogItem, unmatchedIdx) => {
    addToCart({
      itemId: catalogItem._id,
      name: catalogItem.name,
      price: catalogItem.price,
      stock: catalogItem.stock,
      quantity: result.unmatched[unmatchedIdx]?.requestedQuantity || 1,
    });
    setResult((prev) => ({
      ...prev,
      unmatched: prev.unmatched.filter((_, idx) => idx !== unmatchedIdx),
    }));
    setActiveSwapIndex(null);
    setSwapQuery('');
  };

  const filteredCatalog = catalog.filter(
    (c) => c.stock > 0 && c.name.toLowerCase().includes(swapQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-md" onClick={onClose} />
      <div className="glass-dark w-full max-w-xl max-h-[90dvh] rounded-t-[2rem] sm:rounded-[2.5rem] overflow-hidden relative z-10 flex flex-col border border-indigo-500/20">
        <div className="p-4 sm:p-6 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 bg-indigo-500/20 border border-indigo-500/30 rounded-2xl flex items-center justify-center text-indigo-400 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-black text-white truncate">AI Magic List</h2>
              <p className="text-xs text-slate-400 truncate">Supports English, Hindi &amp; Hinglish</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2.5 bg-slate-800/80 hover:bg-slate-700 rounded-full text-slate-300 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] overflow-y-auto space-y-5 flex-1">
          {!result ? (
            <>
              {!file ? (
                <label className="border-2 border-dashed border-indigo-500/40 bg-indigo-950/20 rounded-3xl p-10 flex flex-col items-center justify-center cursor-pointer hover:bg-indigo-950/40 hover:border-indigo-400 transition-all">
                  <div className="w-14 h-14 bg-slate-900 rounded-full flex items-center justify-center mb-3 border border-indigo-500/30">
                    <Upload className="w-7 h-7 text-indigo-400" />
                  </div>
                  <span className="font-bold text-white text-base">Upload or Capture Shopping List</span>
                  <span className="text-slate-400 text-xs mt-1">JPG / PNG up to 10MB</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                  />
                </label>
              ) : (
                <div className="space-y-4">
                  <div className="relative rounded-2xl overflow-hidden border border-slate-700 aspect-video bg-slate-900">
                    <img src={previewUrl} alt="Handwritten list" className="w-full h-full object-cover" />
                    <button
                      onClick={() => setFile(null)}
                      className="absolute bottom-3 right-3 px-3 py-1.5 bg-slate-950/80 text-white text-xs font-bold rounded-lg border border-slate-700 hover:bg-slate-900"
                    >
                      Retake Photo
                    </button>
                  </div>

                  {error && (
                    <div className="bg-rose-900/40 border border-rose-500/30 text-rose-300 p-3 rounded-xl flex items-start gap-2.5 text-sm font-semibold">
                      <AlertTriangle className="w-5 h-5 shrink-0 text-rose-400 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    onClick={handleAnalyze}
                    disabled={isProcessing}
                    className="w-full py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-2xl font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" /> Matching against store stock...
                      </>
                    ) : (
                      <>
                        <Camera className="w-5 h-5" /> Parse Handwritten List
                      </>
                    )}
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" /> Matched in Store ({result.matched.length})
                  </h3>
                  <button
                    onClick={() => {
                      setResult(null);
                      setError('');
                    }}
                    className="text-xs font-bold text-indigo-400 hover:text-indigo-300"
                  >
                    Scan Another Photo
                  </button>
                </div>

                {result.matched.length === 0 ? (
                  <p className="text-sm text-slate-400 bg-slate-900/60 p-4 rounded-2xl border border-slate-800">
                    No direct matches found in this store&apos;s catalog.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {result.matched.map((item) => {
                      const checked = selectedIds.has(item.matchedId);
                      const qty = quantities[item.matchedId] || 1;
                      return (
                        <div
                          key={item.matchedId}
                          className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-colors ${
                            checked
                              ? 'bg-emerald-950/30 border-emerald-500/40'
                              : 'bg-slate-900/50 border-slate-800 opacity-60'
                          }`}
                        >
                          <label className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleItem(item.matchedId)}
                              className="w-4 h-4 accent-emerald-500"
                            />
                            <div className="min-w-0">
                              <p className="font-bold text-white text-sm truncate">
                                {item.name}
                                {item.correctedFrom && (
                                  <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-900/60 text-indigo-300">
                                    OCR recovered
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-emerald-400 font-semibold">
                                ₹{item.price} • {item.stock} in stock
                              </p>
                            </div>
                          </label>
                          <div className="flex items-center gap-2 bg-slate-900 px-2 py-1 rounded-xl border border-slate-700">
                            <button
                              type="button"
                              onClick={() => adjustQty(item.matchedId, -1, item.stock)}
                              className="w-6 h-6 flex items-center justify-center text-slate-300 hover:text-white"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-5 text-center text-xs font-bold text-white">{qty}</span>
                            <button
                              type="button"
                              onClick={() => adjustQty(item.matchedId, 1, item.stock)}
                              className="w-6 h-6 flex items-center justify-center text-indigo-400 hover:text-indigo-300"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {result.unmatched.length > 0 && (
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5 mb-3">
                    <AlertTriangle className="w-4 h-4" /> Unmatched Items ({result.unmatched.length})
                  </h3>
                  <div className="space-y-3">
                    {result.unmatched.map((item, idx) => (
                      <div
                        key={`${item.rawText}-${idx}`}
                        className="p-4 rounded-2xl bg-amber-950/20 border border-amber-500/30 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-bold text-white text-sm">
                              {item.rawText}{' '}
                              <span className="text-amber-300 font-semibold">
                                (x{item.requestedQuantity})
                              </span>
                            </p>
                            <p className="text-xs text-amber-200/70 mt-0.5">{item.reason}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              loadCatalog();
                              setActiveSwapIndex(activeSwapIndex === idx ? null : idx);
                              setSwapQuery(item.rawText);
                            }}
                            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-indigo-300 rounded-xl text-xs font-bold border border-slate-700 shrink-0"
                          >
                            {activeSwapIndex === idx ? 'Close Search' : 'Swap / Find'}
                          </button>
                        </div>

                        {activeSwapIndex === idx && (
                          <div className="pt-2 border-t border-amber-500/20 space-y-2">
                            <div className="relative">
                              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                value={swapQuery}
                                onChange={(e) => setSwapQuery(e.target.value)}
                                placeholder="Search store inventory..."
                                className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white outline-none focus:border-indigo-500"
                              />
                            </div>
                            <div className="max-h-36 overflow-y-auto space-y-1.5">
                              {filteredCatalog.slice(0, 8).map((c) => (
                                <button
                                  key={c._id}
                                  type="button"
                                  onClick={() => handleSwapAdd(c, idx)}
                                  className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-900/90 hover:bg-indigo-950/60 border border-slate-800 text-left text-xs"
                                >
                                  <span className="font-bold text-slate-100 truncate">{c.name}</span>
                                  <span className="text-emerald-400 font-bold shrink-0 ml-2">
                                    ₹{c.price} • Add
                                  </span>
                                </button>
                              ))}
                              {filteredCatalog.length === 0 && (
                                <p className="text-xs text-slate-500 text-center py-2">
                                  No matching in-stock items found.
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {result.matched.length > 0 && (
                <button
                  type="button"
                  onClick={handleAddMatched}
                  disabled={selectedIds.size === 0}
                  className="w-full py-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white rounded-2xl font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <ShoppingCart className="w-5 h-5" /> Add {selectedIds.size} Item
                  {selectedIds.size === 1 ? '' : 's'} to Cart
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
