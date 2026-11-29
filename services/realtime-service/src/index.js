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

let redisStatus = 'disabled';

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'realtime-service',
    redis: redisStatus,
    timestamp: new Date().toISOString(),
  });
});

async function start() {
  const clients = await createRedisClients();
  if (clients) {
    io.adapter(createAdapter(clients.pubClient, clients.subClient));
    redisStatus = 'connected';
  }

  setupSocketManager(io, clients?.eventSubClient || null);

  const PORT = process.env.PORT || 5004;
  server.listen(PORT, () => {
    console.log(`[realtime-service] Running on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('[realtime-service] Startup error:', err);
  process.exit(1);
});
