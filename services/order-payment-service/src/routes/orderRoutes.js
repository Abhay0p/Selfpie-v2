import express from 'express';
import {
  verifyPayment,
  razorpayWebhook,
  getActiveOrder,
  getCustomerOrders,
  getMerchantActiveQueue,
  getMerchantHistory,
  updateOrderStatus,
  exitValidate,
  getRazorpayKey,
} from '../controllers/orderController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

// Razorpay webhook (signature-verified via rawBody)
router.post('/orders/webhook/razorpay', razorpayWebhook);

// Customer endpoints
router.post('/orders/verify-payment', requireAuth, requireRole('customer'), verifyPayment);
router.get('/orders/my-active', requireAuth, requireRole('customer'), getActiveOrder);
router.post('/orders/active', requireAuth, requireRole('customer'), getActiveOrder);
router.get('/orders/my', requireAuth, requireRole('customer'), getCustomerOrders);

// Merchant endpoints
router.get('/orders/merchant/active', requireAuth, requireRole('merchant'), getMerchantActiveQueue);
router.get('/history/:shopId', requireAuth, requireRole('merchant'), getMerchantHistory);
router.put('/orders/:orderIdString/status', requireAuth, requireRole('merchant'), updateOrderStatus);
router.post('/orders/exit-validate', requireAuth, requireRole('merchant'), exitValidate);

// Config
router.get('/config/razorpay', requireAuth, getRazorpayKey);

export default router;
