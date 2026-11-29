import express from 'express';
import {
  getNearbyShops,
  getEntranceQr,
  verifyStoreCheckIn,
  updateShopSettings,
  getStoreInternal,
} from '../controllers/storeController.js';
import { requireAuth, requireRole, requireInternalSecret } from '../middleware/auth.js';

const router = express.Router();

router.get('/shops/nearby', requireAuth, getNearbyShops);
router.get('/shops/entrance-qr', requireAuth, requireRole('merchant'), getEntranceQr);
router.get('/shops/:shopId/entrance-qr', requireAuth, requireRole('merchant'), getEntranceQr);
router.post('/shops/check-in', requireAuth, verifyStoreCheckIn);
router.put('/settings/:shopId', requireAuth, requireRole('merchant'), updateShopSettings);

// Internal service-to-service endpoint
router.get('/internal/stores/:shopId', requireInternalSecret, getStoreInternal);

export default router;
