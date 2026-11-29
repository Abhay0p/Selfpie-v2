import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { connectDatabase } from './config/db.js';
import { initRedis } from './config/redis.js';
import checkoutRoutes from './routes/checkoutRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

dotenv.config();

const app = express();

app.use(helmet());
app.use(morgan('combined'));
if (process.env.ENABLE_CORS === 'true') {
  const origins = process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',').map((s) => s.trim()) : '*';
  app.use(cors({ origin: origins }));
}

app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'order-payment-service', timestamp: new Date().toISOString() });
});

app.use('/api/checkout', checkoutRoutes);
app.use('/api', orderRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

const PORT = process.env.PORT || 5003;

initRedis();

connectDatabase(process.env.MONGODB_URI)
  .then(() => {
    app.listen(PORT, () => {
      console.log(`[order-payment-service] Running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('[order-payment-service] Startup error:', err);
    process.exit(1);
  });
