import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { createProxyMiddleware } from 'http-proxy-middleware';

dotenv.config();

const app = express();
const server = http.createServer(app);

app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(morgan('combined'));

const allowedOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean)
  : ['*'];

app.use(
  cors({
    origin: allowedOrigins.includes('*')
      ? '*'
      : (origin, callback) => {
          if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
          }
          return callback(new Error(`Origin ${origin} not allowed by CORS`));
        },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-razorpay-signature'],
  })
);

const globalLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX) || 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please slow down.' },
});

app.use('/api', globalLimiter);

// Block any direct access to internal service endpoints through the gateway
app.use('/api/internal', (_req, res) => {
  res.status(403).json({ success: false, message: 'Forbidden: internal endpoint' });
});

const SERVICES = {
  authStore: process.env.AUTH_STORE_SERVICE_URL || 'http://127.0.0.1:5001',
  catalogInventory: process.env.CATALOG_INVENTORY_SERVICE_URL || 'http://127.0.0.1:5002',
  orderPayment: process.env.ORDER_PAYMENT_SERVICE_URL || 'http://127.0.0.1:5003',
  realtime: process.env.REALTIME_SERVICE_URL || 'http://127.0.0.1:5004',
};

function makeProxy(target, pathFilter, extraOptions = {}) {
  return createProxyMiddleware({
    target,
    changeOrigin: true,
    pathFilter,
    proxyTimeout: 35000,
    timeout: 35000,
    on: {
      proxyRes: (proxyRes) => {
        // Let the gateway own CORS headers exclusively to avoid duplicate headers
        delete proxyRes.headers['access-control-allow-origin'];
        delete proxyRes.headers['access-control-allow-methods'];
        delete proxyRes.headers['access-control-allow-headers'];
      },
      error: (err, _req, res) => {
        console.error(`[gateway] Proxy error for ${target}:`, err.message);
        if (res && typeof res.status === 'function' && !res.headersSent) {
          res.status(502).json({ success: false, message: 'Upstream service unavailable' });
        }
      },
    },
    ...extraOptions,
  });
}

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'gateway',
    timestamp: new Date().toISOString(),
  });
});

app.get('/health/cluster', async (_req, res) => {
  const entries = Object.entries(SERVICES);
  const results = await Promise.all(
    entries.map(async ([name, url]) => {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3000);
        const resp = await fetch(`${url}/health`, { signal: controller.signal });
        clearTimeout(timer);
        const body = await resp.json();
        return [name, { ok: resp.ok, ...body }];
      } catch (err) {
        return [name, { ok: false, error: err.message }];
      }
    })
  );
  const services = Object.fromEntries(results);
  const allHealthy = Object.values(services).every((s) => s.ok);
  res.status(allHealthy ? 200 : 503).json({ status: allHealthy ? 'ok' : 'degraded', services });
});

// Route proxies (mounted before any body parser so JSON & multipart streams pass cleanly)
app.use(makeProxy(SERVICES.authStore, ['/api/auth', '/api/shops', '/api/settings']));
app.use(makeProxy(SERVICES.catalogInventory, ['/api/inventory', '/api/ai-match']));
app.use(makeProxy(SERVICES.orderPayment, ['/api/checkout', '/api/orders', '/api/history', '/api/config']));

const socketProxy = makeProxy(SERVICES.realtime, ['/socket.io'], { ws: true });
app.use(socketProxy);

server.on('upgrade', (req, socket, head) => {
  if (req.url && req.url.startsWith('/socket.io')) {
    socketProxy.upgrade(req, socket, head);
  }
});

app.use((_req, res) => {
  res.status(404).json({ success: false, message: 'Gateway route not found' });
});

const PORT = process.env.PORT || 8080;
server.listen(PORT, () => {
  console.log(`[gateway] Running on port ${PORT}`);
});
