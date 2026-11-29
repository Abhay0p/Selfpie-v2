import crypto from 'crypto';
import mongoose from 'mongoose';
import { User } from '../models/User.js';

function getEntranceSecret() {
  return process.env.ENTRANCE_QR_SECRET || process.env.JWT_SECRET;
}

function signEntranceStoreId(shopId) {
  const secret = getEntranceSecret();
  if (!secret) throw new Error('ENTRANCE_QR_SECRET or JWT_SECRET must be defined');
  return crypto.createHmac('sha256', secret).update(`store:${shopId}`).digest('hex').slice(0, 16);
}

function buildEntranceQrPayload(shopId) {
  const sig = signEntranceStoreId(shopId);
  return `selfpie://store/${shopId}?sig=${sig}`;
}

function parseEntrancePayload(rawInput) {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return { valid: false, reason: 'Empty store identifier' };

  if (trimmed.startsWith('selfpie://store/')) {
    try {
      const url = new URL(trimmed.replace('selfpie://', 'https://'));
      const segments = url.pathname.split('/').filter(Boolean);
      const shopId = segments[1] || segments[0];
      const sig = url.searchParams.get('sig');
      if (!shopId || !mongoose.Types.ObjectId.isValid(shopId) || !sig) {
        return { valid: false, reason: 'Malformed entrance QR payload' };
      }
      const expected = signEntranceStoreId(shopId);
      const sigBuf = Buffer.from(sig);
      const expBuf = Buffer.from(expected);
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        return { valid: false, reason: 'Invalid entrance QR signature' };
      }
      return { valid: true, shopId, verifiedSignature: true };
    } catch {
      return { valid: false, reason: 'Invalid entrance QR format' };
    }
  }

  if (mongoose.Types.ObjectId.isValid(trimmed)) {
    return { valid: true, shopId: trimmed, verifiedSignature: false };
  }

  return { valid: false, reason: 'Invalid Store ID format' };
}

function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (v) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export async function getNearbyShops(req, res, next) {
  try {
    const { lat, lng } = req.query;
    const shops = await User.find({ role: 'merchant' }).select('-password -role').lean();

    const userLat = lat !== undefined ? parseFloat(lat) : NaN;
    const userLng = lng !== undefined ? parseFloat(lng) : NaN;
    const hasUserCoords = Number.isFinite(userLat) && Number.isFinite(userLng);

    const enriched = shops.map((shop) => {
      let distanceKm;
      if (
        hasUserCoords &&
        shop.location &&
        Number.isFinite(shop.location.lat) &&
        Number.isFinite(shop.location.lng) &&
        (shop.location.lat !== 0 || shop.location.lng !== 0)
      ) {
        distanceKm = haversineDistanceKm(userLat, userLng, shop.location.lat, shop.location.lng);
      } else {
        distanceKm = hasUserCoords ? 9999 : undefined;
      }
      return { ...shop, distanceKm };
    });

    if (hasUserCoords) {
      enriched.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
    }

    return res.json({ success: true, data: enriched });
  } catch (error) {
    next(error);
  }
}

export async function getEntranceQr(req, res, next) {
  try {
    const shopId = req.params.shopId || req.user._id;
    if (req.user.role === 'merchant' && req.user._id !== shopId) {
      return res.status(403).json({ success: false, message: 'Cannot generate QR for another store' });
    }
    const shop = await User.findOne({ _id: shopId, role: 'merchant' }).select('shopName').lean();
    if (!shop) {
      return res.status(404).json({ success: false, message: 'Store not found' });
    }
    return res.json({
      success: true,
      data: {
        shopId,
        shopName: shop.shopName,
        qrPayload: buildEntranceQrPayload(shopId),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyStoreCheckIn(req, res, next) {
  try {
    const raw = req.body.qrPayload ?? req.body.shopId;
    const parsed = parseEntrancePayload(raw);
    if (!parsed.valid) {
      return res.status(400).json({ success: false, message: parsed.reason });
    }

    const shop = await User.findOne({ _id: parsed.shopId, role: 'merchant' })
      .select('-password -role')
      .lean();
    if (!shop) {
      return res.status(404).json({ success: false, message: 'Store not found' });
    }

    return res.json({
      success: true,
      data: {
        shop,
        verifiedSignature: parsed.verifiedSignature,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateShopSettings(req, res, next) {
  try {
    const { shopId } = req.params;
    if (req.user._id !== shopId) {
      return res.status(403).json({ success: false, message: 'Forbidden: cannot edit another store' });
    }

    const { shopName, upiId, prepTime, location } = req.body;
    const updateData = {};
    if (typeof shopName === 'string' && shopName.trim()) updateData.shopName = shopName.trim();
    if (upiId !== undefined) updateData.upiId = upiId ? String(upiId).trim() : null;
    if (prepTime !== undefined) {
      const parsed = Number(prepTime);
      if (!Number.isFinite(parsed) || parsed < 1) {
        return res.status(400).json({ success: false, message: 'Preparation time must be at least 1 minute' });
      }
      updateData.prepTime = parsed;
    }
    if (location && typeof location.lat === 'number' && typeof location.lng === 'number') {
      updateData.location = { lat: location.lat, lng: location.lng };
    }

    const updated = await User.findOneAndUpdate(
      { _id: shopId, role: 'merchant' },
      { $set: updateData },
      { new: true }
    )
      .select('-password')
      .lean();

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Store not found' });
    }

    return res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
}

export async function getStoreInternal(req, res, next) {
  try {
    const { shopId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(shopId)) {
      return res.status(400).json({ success: false, message: 'Invalid shopId' });
    }
    const shop = await User.findOne({ _id: shopId, role: 'merchant' })
      .select('shopName prepTime upiId location')
      .lean();
    if (!shop) {
      return res.status(404).json({ success: false, message: 'Store not found' });
    }
    return res.json({ success: true, data: shop });
  } catch (error) {
    next(error);
  }
}
