import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { API_BASE_URL } from '../config';

export function useSocket({ token, enabled = true, rooms = [], onConnect, events = {} }) {
  const eventsRef = useRef(events);
  const onConnectRef = useRef(onConnect);
  const roomsKey = JSON.stringify(rooms);

  useEffect(() => {
    eventsRef.current = events;
    onConnectRef.current = onConnect;
  });

  useEffect(() => {
    if (!enabled || !token) return undefined;

    const socket = io(API_BASE_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
    });

    const parsedRooms = JSON.parse(roomsKey);

    const joinRooms = () => {
      for (const room of parsedRooms) {
        if (room.type === 'merchant') socket.emit('join_merchant');
        if (room.type === 'shop' && room.id) socket.emit('join_shop', room.id);
        if (room.type === 'order' && room.id) socket.emit('track_order', room.id);
      }
      if (onConnectRef.current) {
        onConnectRef.current(socket);
      }
    };

    socket.on('connect', joinRooms);

    const boundHandlers = Object.keys(eventsRef.current).map((eventName) => {
      const handler = (payload) => eventsRef.current[eventName]?.(payload);
      socket.on(eventName, handler);
      return [eventName, handler];
    });

    return () => {
      socket.off('connect', joinRooms);
      for (const [eventName, handler] of boundHandlers) {
        socket.off(eventName, handler);
      }
      socket.disconnect();
    };
  }, [token, enabled, roomsKey]);
}
