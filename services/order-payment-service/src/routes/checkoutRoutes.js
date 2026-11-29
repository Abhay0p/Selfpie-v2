import express from 'express';
import { generateCheckout } from '../controllers/orderController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.post('/', requireAuth, requireRole('customer'), generateCheckout);

export default router;
