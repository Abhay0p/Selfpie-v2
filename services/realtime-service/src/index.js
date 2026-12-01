import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createRedisClients } from './config/redis.js';
import { setupSocketManager } from './socket/socketManager.js';

dotenv.config();

const app = express();
const server = http.createServer(app);

app.use(helmet());

const allowedOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean)
  : ['*'];

app.use(cors({ origin: allowedOrigins.includes('*') ? '*' : allowedOrigins }));

const io = new Server(server, {
  cors: {
    origin: allowedOrigins.includes('*') ? '*' : allowedOrigins,
    methods: ['GET', 'POST'],
  },
});

const redis = createRedisClients();

if (redis.pubClient && redis.subClient) {
  io.adapter(createAdapter(redis.pubClient, redis.subClient));
}

setupSocketManager(io, redis.eventSubClient);

app.get('/health', (_req, res) => {
  const { status: redisStatus, lastError } = redis.getState();
  const healthy = redisStatus === 'ready' || redisStatus === 'disabled';

  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    service: 'realtime-service',
    redis: redisStatus,
    ...(lastError ? { redisError: lastError } : {}),
    timestamp: new Date().toISOString(),
  });
});

const PORT = process.env.PORT || 5004;
server.listen(PORT, () => {
  console.log(`[realtime-service] Running on port ${PORT}`);
});
