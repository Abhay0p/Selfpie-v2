import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { connectDatabase } from './config/db.js';
import { initRedis } from './config/redis.js';
import inventoryRoutes from './routes/inventoryRoutes.js';
import aiMatchRoutes from './routes/aiMatchRoutes.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

dotenv.config();

const app = express();

app.use(helmet());
app.use(morgan('combined'));
if (process.env.ENABLE_CORS === 'true') {
  const origins = process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',').map((s) => s.trim()) : '*';
  app.use(cors({ origin: origins }));
}
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'catalog-inventory-service',
    ocrProvider: process.env.OCR_PROVIDER || 'gemini',
    loraPostCorrectionEnabled: Boolean(
      (process.env.OCR_PROVIDER || '').toLowerCase() === 'custom_lora' &&
        String(process.env.LORA_OCR_URL || '').trim()
    ),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api', inventoryRoutes);
app.use('/api', aiMatchRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

const PORT = process.env.PORT || 5002;

initRedis();

connectDatabase(process.env.MONGODB_URI)
  .then(() => {
    app.listen(PORT, () => {
      console.log(`[catalog-inventory-service] Running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('[catalog-inventory-service] Startup error:', err);
    process.exit(1);
  });
