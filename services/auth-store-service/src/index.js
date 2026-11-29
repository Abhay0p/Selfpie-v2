import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { connectDatabase } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import storeRoutes from './routes/storeRoutes.js';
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
  res.json({ status: 'ok', service: 'auth-store-service', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api', storeRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

const PORT = process.env.PORT || 5001;

connectDatabase(process.env.MONGODB_URI)
  .then(() => {
    app.listen(PORT, () => {
      console.log(`[auth-store-service] Running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('[auth-store-service] Startup error:', err);
    process.exit(1);
  });
