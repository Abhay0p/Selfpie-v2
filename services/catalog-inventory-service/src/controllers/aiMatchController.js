import mongoose from 'mongoose';
import { Item } from '../models/Item.js';
import { checkRateLimit } from '../config/redis.js';
import { matchShoppingList } from '../services/ocr/ocrProvider.js';

export async function matchAIList(req, res, next) {
  try {
    const { shopId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(shopId)) {
      return res.status(400).json({ success: false, message: 'Invalid shopId' });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No list image uploaded' });
    }

    const maxPerMin = Number(process.env.AI_RATE_LIMIT_PER_MIN) || 10;
    const rateKey = `rl:ai_match:${req.user._id}`;
    const rateStatus = await checkRateLimit(rateKey, maxPerMin, 60);
    if (!rateStatus.allowed) {
      return res.status(429).json({
        success: false,
        message: 'AI scanner rate limit reached. Please wait a minute and try again.',
      });
    }

    const inventory = await Item.find({ shopId }).lean();
    if (inventory.length === 0) {
      return res.json({
        success: true,
        data: { matched: [], unmatched: [] },
      });
    }

    const result = await matchShoppingList(req.file.buffer, inventory, req.file.mimetype);
    return res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}
