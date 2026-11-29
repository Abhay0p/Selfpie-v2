import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useCartStore = create(
  persist(
    (set) => ({
      currentShopId: null,
      currentShopName: '',
      cartItems: [],
      activeOrderId: null,

      setShop: (shopId, shopName = '') =>
        set((state) => {
          if (!shopId) {
            return { currentShopId: null, currentShopName: '', cartItems: [] };
          }
          // Scope cart strictly to the checked-in shopId
          if (state.currentShopId && state.currentShopId !== shopId) {
            return { currentShopId: shopId, currentShopName: shopName, cartItems: [] };
          }
          return {
            currentShopId: shopId,
            currentShopName: shopName || state.currentShopName,
          };
        }),

      setActiveOrderId: (id) => set({ activeOrderId: id || null }),

      addToCart: (item) =>
        set((state) => {
          const itemId = item.itemId || item.id || item._id;
          if (!itemId) return state;
          const addQty = Math.max(1, Math.floor(Number(item.quantity) || 1));
          const maxStock = typeof item.stock === 'number' ? item.stock : Infinity;

          const existing = state.cartItems.find((i) => i.itemId === itemId);
          if (existing) {
            const nextQty = Math.min(maxStock, existing.quantity + addQty);
            return {
              cartItems: state.cartItems.map((i) =>
                i.itemId === itemId ? { ...i, quantity: nextQty, price: item.price ?? i.price, stock: item.stock ?? i.stock } : i
              ),
            };
          }

          return {
            cartItems: [
              ...state.cartItems,
              {
                itemId,
                name: item.name,
                price: Number(item.price),
                stock: item.stock,
                quantity: Math.min(maxStock, addQty),
              },
            ],
          };
        }),

      removeFromCart: (itemId) =>
        set((state) => ({
          cartItems: state.cartItems.filter((i) => i.itemId !== itemId),
        })),

      updateQuantity: (itemId, quantity) =>
        set((state) => {
          if (quantity <= 0) {
            return { cartItems: state.cartItems.filter((i) => i.itemId !== itemId) };
          }
          return {
            cartItems: state.cartItems.map((i) => {
              if (i.itemId !== itemId) return i;
              const maxStock = typeof i.stock === 'number' ? i.stock : Infinity;
              return { ...i, quantity: Math.min(maxStock, quantity) };
            }),
          };
        }),

      clearCart: () => set({ cartItems: [] }),
    }),
    {
      name: 'selfpie-v2-cart',
      partialize: (state) => ({
        currentShopId: state.currentShopId,
        currentShopName: state.currentShopName,
        cartItems: state.cartItems,
        activeOrderId: state.activeOrderId,
      }),
    }
  )
);
