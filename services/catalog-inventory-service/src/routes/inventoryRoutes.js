import express from 'express';
import {
  getInventory,
  createItem,
  updateItem,
  deleteItem,
  scanBarcode,
  validateAndPriceItems,
  deductStockInternal,
  restoreStockInternal,
} from '../controllers/inventoryController.js';
import { requireAuth, requireRole, requireInternalSecret } from '../middleware/auth.js';

const router = express.Router();

router.get('/inventory/scan/:shopId/:barcode', requireAuth, scanBarcode);
router.get('/inventory/:shopId', requireAuth, getInventory);
router.post('/inventory/:shopId', requireAuth, requireRole('merchant'), createItem);
router.put('/inventory/:shopId/:itemId', requireAuth, requireRole('merchant'), updateItem);
router.delete('/inventory/:shopId/:itemId', requireAuth, requireRole('merchant'), deleteItem);

// Internal endpoints (blocked externally by gateway + verified via x-internal-secret)
router.post('/internal/items/validate-and-price', requireInternalSecret, validateAndPriceItems);
router.post('/internal/items/deduct-stock', requireInternalSecret, deductStockInternal);
router.post('/internal/items/restore-stock', requireInternalSecret, restoreStockInternal);

export default router;
