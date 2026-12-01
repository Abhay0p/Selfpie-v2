import jwt from 'jsonwebtoken';
import { EVENTS_CHANNEL } from '../config/redis.js';

export function setupSocketManager(io, eventSubClient) {
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) {
      return next(new Error('Authentication token required'));
    }
    try {
      if (!process.env.JWT_SECRET) {
        return next(new Error('JWT_SECRET missing'));
      }
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = {
        _id: decoded._id,
        role: decoded.role,
        email: decoded.email,
      };
      next();
    } catch {
      next(new Error('Invalid authentication token'));
    }
  });

  io.on('connection', (socket) => {
    const { _id, role } = socket.user;

    if (role === 'merchant') {
      socket.join(`merchant_${_id}`);
    } else if (role === 'customer') {
      socket.join(`customer_${_id}`);
    }

    socket.on('join_merchant', () => {
      if (socket.user.role === 'merchant') {
        socket.join(`merchant_${socket.user._id}`);
      }
    });

    socket.on('join_shop', (shopId) => {
      if (typeof shopId === 'string' && shopId.trim()) {
        socket.join(`shop_${shopId.trim()}`);
      }
    });

    socket.on('leave_shop', (shopId) => {
      if (typeof shopId === 'string' && shopId.trim()) {
        socket.leave(`shop_${shopId.trim()}`);
      }
    });

    socket.on('track_order', (orderId) => {
      if (typeof orderId === 'string' && orderId.trim()) {
        socket.join(`order_${orderId.trim()}`);
      }
    });
  });

  if (eventSubClient) {
    const subscribeEvents = () => {
      eventSubClient.subscribe(EVENTS_CHANNEL, (err) => {
        if (err) {
          console.error('[realtime-service] Failed to subscribe to events channel:', err.message);
        } else {
          console.log(`[realtime-service] Subscribed to ${EVENTS_CHANNEL}`);
        }
      });
    };

    if (eventSubClient.status === 'ready') {
      subscribeEvents();
    }
    eventSubClient.on('ready', subscribeEvents);

    eventSubClient.on('message', (channel, rawMessage) => {
      if (channel !== EVENTS_CHANNEL) return;
      try {
        const { event, payload } = JSON.parse(rawMessage);
        if (!event || !payload) return;

        if (event === 'order_received' && payload.shopId) {
          io.to(`merchant_${payload.shopId}`).emit('order_received', payload);
        } else if (event === 'order_status_changed' && payload.orderId) {
          io.to(`order_${payload.orderId}`).emit('order_status_changed', payload);
          if (payload.customerId) {
            io.to(`customer_${payload.customerId}`).emit('order_status_changed', payload);
          }
          if (payload.shopId) {
            io.to(`merchant_${payload.shopId}`).emit('order_status_changed', payload);
          }
        } else if (event === 'inventory_changed' && payload.shopId) {
          io.to(`shop_${payload.shopId}`).emit('inventory_refresh', { shopId: payload.shopId });
          io.to(`merchant_${payload.shopId}`).emit('inventory_refresh', { shopId: payload.shopId });
        }
      } catch (err) {
        console.error('[realtime-service] Malformed event message:', err.message);
      }
    });
  }
}
