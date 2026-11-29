import crypto from 'crypto';
import jwt from 'jsonwebtoken';

const ORDER_CHARSET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function generateOrderId() {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ORDER_CHARSET[crypto.randomInt(0, ORDER_CHARSET.length)];
  }
  return `ORD-${code}`;
}

export function generateNonce() {
  return crypto.randomBytes(12).toString('hex');
}

function getGatePassSecret() {
  const secret = process.env.GATE_PASS_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('GATE_PASS_SECRET or JWT_SECRET must be defined');
  }
  return secret;
}

export function signGatePassToken({ orderIdString, shopId, customerId, nonce }) {
  return jwt.sign(
    {
      oid: orderIdString,
      sid: shopId,
      cid: customerId,
      jti: nonce,
      typ: 'gate_pass',
    },
    getGatePassSecret(),
    { expiresIn: '48h' }
  );
}

export function verifyGatePassToken(token) {
  const decoded = jwt.verify(token, getGatePassSecret());
  if (decoded?.typ !== 'gate_pass' || !decoded.oid || !decoded.sid || !decoded.jti) {
    throw new Error('Invalid gate pass payload');
  }
  return {
    orderIdString: decoded.oid,
    shopId: decoded.sid,
    customerId: decoded.cid,
    nonce: decoded.jti,
  };
}

export function verifyRazorpayPaymentSignature({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) {
    throw new Error('RAZORPAY_KEY_SECRET is not configured');
  }
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return false;
  }

  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');

  const sigBuf = Buffer.from(String(razorpaySignature), 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export function verifyRazorpayWebhookSignature(rawBody, signature) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET;
  if (!secret || !signature || !rawBody) {
    return false;
  }
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const sigBuf = Buffer.from(String(signature), 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(sigBuf, expBuf);
}
