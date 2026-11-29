import mongoose from 'mongoose';
import Razorpay from 'razorpay';
import { Order } from '../models/Order.js';
import { publishEvent } from '../config/redis.js';
import {
  generateOrderId,
  generateNonce,
  signGatePassToken,
  verifyGatePassToken,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../utils/gatePass.js';
import {
  fetchStoreDetails,
  validateAndPriceCart,
  deductStoreStock,
  restoreStoreStock,
} from '../utils/serviceClients.js';

function getRazorpayInstance() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    const err = new Error('Razorpay credentials are not configured on server');
    err.statusCode = 503;
    throw err;
  }
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

function serializeOrderForClient(order) {
  const obj = typeof order.toObject === 'function' ? order.toObject() : order;
  return {
    id: obj.orderIdString,
    orderIdString: obj.orderIdString,
    shopId: obj.shopId?.toString(),
    customerId: obj.customerId?.toString(),
    shopName: obj.shopName,
    estPrepTime: obj.estPrepTime,
    items: obj.items,
    total: obj.total,
    status: obj.status,
    pickupTime: obj.pickupTime,
    razorpayOrderId: obj.razorpayOrderId,
    gatePassToken: ['Pending', 'Accepted', 'Ready for Pickup'].includes(obj.status)
      ? obj.gatePassToken
      : undefined,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
  };
}

export async function generateCheckout(req, res, next) {
  try {
    const { shopId, items, pickupTime } = req.body;
    if (!mongoose.Types.ObjectId.isValid(shopId)) {
      return res.status(400).json({ success: false, message: 'Valid shopId is required' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Cart cannot be empty' });
    }

    const [store, validated] = await Promise.all([
      fetchStoreDetails(shopId),
      validateAndPriceCart(shopId, items),
    ]);

    if (validated.total <= 0) {
      return res.status(400).json({ success: false, message: 'Order total must be greater than zero' });
    }

    const razorpay = getRazorpayInstance();

    let createdOrder = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const orderIdString = generateOrderId();
      const nonce = generateNonce();
      const gatePassToken = signGatePassToken({
        orderIdString,
        shopId,
        customerId: req.user._id,
        nonce,
      });

      const rzpOrder = await razorpay.orders.create({
        amount: Math.round(validated.total * 100),
        currency: 'INR',
        receipt: orderIdString,
      });

      try {
        createdOrder = await Order.create({
          shopId,
          customerId: req.user._id,
          shopName: store.shopName || 'Store',
          estPrepTime: store.prepTime || 15,
          orderIdString,
          razorpayOrderId: rzpOrder.id,
          items: validated.items,
          total: validated.total,
          pickupTime: pickupTime || 'As soon as possible',
          status: 'Pending Payment',
          gatePassNonce: nonce,
          gatePassToken,
        });
        break;
      } catch (err) {
        if (err.code === 11000 && attempt < 4) {
          continue;
        }
        throw err;
      }
    }

    return res.status(201).json({
      success: true,
      orderId: createdOrder.orderIdString,
      razorpayOrderId: createdOrder.razorpayOrderId,
      total: createdOrder.total,
      keyId: process.env.RAZORPAY_KEY_ID,
      data: serializeOrderForClient(createdOrder),
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyPayment(req, res, next) {
  try {
    const { orderIdString, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!orderIdString) {
      return res.status(400).json({ success: false, message: 'orderIdString is required' });
    }

    const order = await Order.findOne({ orderIdString, customerId: req.user._id });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (order.status !== 'Pending Payment') {
      if (['Pending', 'Accepted', 'Ready for Pickup', 'Completed'].includes(order.status)) {
        return res.json({
          success: true,
          alreadyVerified: true,
          message: 'Payment already verified',
          data: serializeOrderForClient(order),
        });
      }
      return res.status(400).json({ success: false, message: `Order is in ${order.status} state` });
    }

    if (razorpay_order_id && razorpay_order_id !== order.razorpayOrderId) {
      return res.status(400).json({ success: false, message: 'Razorpay order ID mismatch' });
    }

    const signatureValid = verifyRazorpayPaymentSignature({
      razorpayOrderId: order.razorpayOrderId,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });

    if (!signatureValid) {
      return res.status(400).json({ success: false, message: 'Invalid payment signature' });
    }

    await deductStoreStock(
      order.shopId.toString(),
      order.items.map((it) => ({ itemId: it.itemId.toString(), quantity: it.quantity }))
    );

    order.status = 'Pending';
    order.razorpayPaymentId = razorpay_payment_id;
    order.paidAt = new Date();
    await order.save();

    await publishEvent('order_received', {
      orderId: order.orderIdString,
      shopId: order.shopId.toString(),
      customerId: order.customerId.toString(),
      total: order.total,
      items: order.items,
      status: order.status,
      pickupTime: order.pickupTime,
      createdAt: order.createdAt,
    });

    return res.json({
      success: true,
      message: 'Payment verified and stock deducted',
      data: serializeOrderForClient(order),
    });
  } catch (error) {
    next(error);
  }
}

export async function razorpayWebhook(req, res, next) {
  try {
    const signature = req.headers['x-razorpay-signature'];
    if (!verifyRazorpayWebhookSignature(req.rawBody, signature)) {
      return res.status(400).json({ success: false, message: 'Invalid webhook signature' });
    }

    const eventType = req.body?.event;
    if (eventType !== 'payment.captured' && eventType !== 'order.paid') {
      return res.json({ success: true, ignored: true });
    }

    const paymentEntity = req.body?.payload?.payment?.entity;
    const razorpayOrderId = paymentEntity?.order_id;
    const razorpayPaymentId = paymentEntity?.id;
    if (!razorpayOrderId) {
      return res.json({ success: true, ignored: true });
    }

    const order = await Order.findOne({ razorpayOrderId });
    if (!order || order.status !== 'Pending Payment') {
      return res.json({ success: true, alreadyProcessed: true });
    }

    await deductStoreStock(
      order.shopId.toString(),
      order.items.map((it) => ({ itemId: it.itemId.toString(), quantity: it.quantity }))
    );

    order.status = 'Pending';
    order.razorpayPaymentId = razorpayPaymentId;
    order.paidAt = new Date();
    await order.save();

    await publishEvent('order_received', {
      orderId: order.orderIdString,
      shopId: order.shopId.toString(),
      customerId: order.customerId.toString(),
      total: order.total,
      items: order.items,
      status: order.status,
      pickupTime: order.pickupTime,
      createdAt: order.createdAt,
    });

    return res.json({ success: true });
  } catch (error) {
    next(error);
  }
}

export async function getActiveOrder(req, res, next) {
  try {
    const orderIdString = req.body?.orderIdString || req.query?.orderIdString;
    const filter = {
      customerId: req.user._id,
      status: { $in: ['Pending Payment', 'Pending', 'Accepted', 'Ready for Pickup'] },
    };
    if (orderIdString) {
      filter.orderIdString = orderIdString;
    }

    const order = await Order.findOne(filter).sort({ createdAt: -1 });
    if (!order) {
      return res.status(404).json({ success: false, message: 'No active order found' });
    }

    return res.json({ success: true, data: serializeOrderForClient(order) });
  } catch (error) {
    next(error);
  }
}

export async function getCustomerOrders(req, res, next) {
  try {
    const orders = await Order.find({ customerId: req.user._id }).sort({ createdAt: -1 }).limit(50);
    return res.json({
      success: true,
      data: orders.map(serializeOrderForClient),
    });
  } catch (error) {
    next(error);
  }
}

export async function getMerchantActiveQueue(req, res, next) {
  try {
    const orders = await Order.find({
      shopId: req.user._id,
      status: { $in: ['Pending', 'Accepted', 'Ready for Pickup'] },
    }).sort({ createdAt: -1 });

    return res.json({
      success: true,
      data: orders.map(serializeOrderForClient),
    });
  } catch (error) {
    next(error);
  }
}

export async function getMerchantHistory(req, res, next) {
  try {
    const { shopId } = req.params;
    if (req.user._id !== shopId) {
      return res.status(403).json({ success: false, message: 'Cannot access another store history' });
    }

    const history = await Order.find({
      shopId,
      status: { $in: ['Completed', 'Pending', 'Accepted', 'Ready for Pickup', 'Rejected'] },
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    let salesToday = 0;
    let ordersToday = 0;
    let pendingExits = 0;

    for (const order of history) {
      if (['Pending', 'Accepted', 'Ready for Pickup'].includes(order.status)) {
        pendingExits += 1;
      }
      if (
        order.createdAt >= startOfDay &&
        ['Pending', 'Accepted', 'Ready for Pickup', 'Completed'].includes(order.status)
      ) {
        salesToday += order.total;
        ordersToday += 1;
      }
    }

    return res.json({
      success: true,
      data: history,
      kpis: {
        salesToday: Math.round(salesToday * 100) / 100,
        ordersToday,
        pendingExits,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateOrderStatus(req, res, next) {
  try {
    const { orderIdString } = req.params;
    const { status } = req.body;
    const allowedTargets = ['Accepted', 'Ready for Pickup', 'Rejected'];

    if (!allowedTargets.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid target order status' });
    }

    const order = await Order.findOne({ orderIdString, shopId: req.user._id });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const validTransitions = {
      Pending: ['Accepted', 'Rejected'],
      Accepted: ['Ready for Pickup', 'Rejected'],
    };

    if (!validTransitions[order.status]?.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot transition order from ${order.status} to ${status}`,
      });
    }

    if (status === 'Rejected') {
      await restoreStoreStock(
        order.shopId.toString(),
        order.items.map((it) => ({ itemId: it.itemId.toString(), quantity: it.quantity }))
      );
    }

    order.status = status;
    await order.save();

    await publishEvent('order_status_changed', {
      orderId: order.orderIdString,
      shopId: order.shopId.toString(),
      customerId: order.customerId.toString(),
      status: order.status,
    });

    return res.json({ success: true, data: serializeOrderForClient(order) });
  } catch (error) {
    next(error);
  }
}

export async function exitValidate(req, res, next) {
  try {
    const { gatePassToken, orderIdString: rawOrderId } = req.body;
    let targetOrderId = rawOrderId ? String(rawOrderId).trim().toUpperCase() : null;
    let nonceCheck = null;

    if (gatePassToken) {
      let decoded;
      try {
        decoded = verifyGatePassToken(String(gatePassToken).trim());
      } catch {
        return res.status(400).json({ success: false, message: 'Invalid or tampered Gate Pass QR signature' });
      }
      if (decoded.shopId !== req.user._id) {
        return res.status(403).json({ success: false, message: 'Gate Pass belongs to a different store' });
      }
      targetOrderId = decoded.orderIdString;
      nonceCheck = decoded.nonce;
    }

    if (!targetOrderId) {
      return res.status(400).json({ success: false, message: 'Gate Pass QR or Order ID is required' });
    }

    const atomicFilter = {
      orderIdString: targetOrderId,
      shopId: req.user._id,
      status: { $in: ['Pending', 'Accepted', 'Ready for Pickup'] },
    };
    if (nonceCheck) {
      atomicFilter.gatePassNonce = nonceCheck;
    }

    const validatedOrder = await Order.findOneAndUpdate(
      atomicFilter,
      { $set: { status: 'Completed', exitedAt: new Date() } },
      { new: true }
    );

    if (!validatedOrder) {
      const existing = await Order.findOne({ orderIdString: targetOrderId, shopId: req.user._id }).lean();
      if (!existing) {
        return res.status(404).json({ success: false, message: 'Invalid Gate Pass: Order not found for this store.' });
      }
      if (nonceCheck && existing.gatePassNonce !== nonceCheck) {
        return res.status(400).json({ success: false, message: 'Gate Pass nonce mismatch.' });
      }
      if (existing.status === 'Completed') {
        return res.status(400).json({ success: false, message: 'Fraud Alert: Gate pass already scanned & used.' });
      }
      return res.status(400).json({ success: false, message: `Exit denied: Order is ${existing.status}.` });
    }

    await publishEvent('order_status_changed', {
      orderId: validatedOrder.orderIdString,
      shopId: validatedOrder.shopId.toString(),
      customerId: validatedOrder.customerId.toString(),
      status: 'Completed',
    });

    return res.json({
      success: true,
      message: `Gate pass validated for ${validatedOrder.orderIdString}. Customer cleared to exit.`,
      data: serializeOrderForClient(validatedOrder),
    });
  } catch (error) {
    next(error);
  }
}

export function getRazorpayKey(_req, res) {
  if (!process.env.RAZORPAY_KEY_ID) {
    return res.status(404).json({ success: false, message: 'Razorpay key not configured on server' });
  }
  return res.json({ success: true, keyId: process.env.RAZORPAY_KEY_ID });
}
