import { useState, useCallback, useEffect } from 'react';
import { apiRequest } from '../api/client';
import { useSocket } from './useSocket';

export function useMerchantOrders({ token, shopId }) {
  const [activeOrders, setActiveOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadActiveQueue = useCallback(async () => {
    if (!token || !shopId) return [];
    const res = await apiRequest('/api/orders/merchant/active', { role: 'merchant' });
    return res.data || [];
  }, [token, shopId]);

  const fetchActiveQueue = useCallback(() => {
    if (!token || !shopId) return;
    loadActiveQueue()
      .then((data) => {
        setActiveOrders(data);
        setError('');
      })
      .catch((err) => setError(err.message || 'Failed to load active queue'))
      .finally(() => setLoading(false));
  }, [token, shopId, loadActiveQueue]);

  useEffect(() => {
    let cancelled = false;
    loadActiveQueue()
      .then((data) => {
        if (!cancelled) {
          setActiveOrders(data);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Failed to load active queue');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadActiveQueue]);

  useSocket({
    token,
    enabled: Boolean(token && shopId),
    rooms: [{ type: 'merchant' }],
    onConnect: fetchActiveQueue,
    events: {
      order_received: (order) => {
        if (order.shopId !== shopId) return;
        setActiveOrders((prev) => {
          const exists = prev.some((o) => o.orderIdString === order.orderId || o.id === order.orderId);
          if (exists) return prev;
          return [
            {
              id: order.orderId,
              orderIdString: order.orderId,
              shopId: order.shopId,
              items: order.items || [],
              total: order.total,
              status: order.status || 'Pending',
              pickupTime: order.pickupTime,
              createdAt: order.createdAt || new Date().toISOString(),
            },
            ...prev,
          ];
        });
      },
      order_status_changed: ({ orderId, status }) => {
        if (!orderId) return;
        if (status === 'Completed' || status === 'Rejected') {
          setActiveOrders((prev) => prev.filter((o) => o.orderIdString !== orderId && o.id !== orderId));
        } else {
          setActiveOrders((prev) =>
            prev.map((o) =>
              o.orderIdString === orderId || o.id === orderId ? { ...o, status } : o
            )
          );
        }
      },
    },
  });

  const updateOrderStatus = async (orderIdString, status) => {
    try {
      const res = await apiRequest(`/api/orders/${orderIdString}/status`, {
        method: 'PUT',
        role: 'merchant',
        body: { status },
      });

      if (status === 'Rejected' || status === 'Completed') {
        setActiveOrders((prev) => prev.filter((o) => o.orderIdString !== orderIdString));
      } else {
        setActiveOrders((prev) =>
          prev.map((o) => (o.orderIdString === orderIdString ? res.data : o))
        );
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message || 'Status update failed' };
    }
  };

  return { activeOrders, loading, error, refreshQueue: fetchActiveQueue, updateOrderStatus };
}
