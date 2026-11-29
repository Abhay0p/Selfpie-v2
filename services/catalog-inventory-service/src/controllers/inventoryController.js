import mongoose from 'mongoose';
import { Item } from '../models/Item.js';
import { publishEvent } from '../config/redis.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function getInventory(req, res, next) {
  try {
    const { shopId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(shopId)) {
      return res.status(400).json({ success: false, message: 'Invalid shopId' });
    }
    const items = await Item.find({ shopId }).sort({ createdAt: -1 }).lean();
    return res.json({ success: true, data: items });
  } catch (error) {
    next(error);
  }
}

export async function createItem(req, res, next) {
  try {
    const { shopId } = req.params;
    if (req.user._id !== shopId) {
      return res.status(403).json({ success: false, message: 'Cannot modify another store inventory' });
    }

    const { name, price, stock, barcode } = req.body;
    if (!name || price === undefined || Number(price) < 0) {
      return res.status(400).json({ success: false, message: 'Valid item name and non-negative price are required' });
    }

    const payload = {
      shopId,
      name: String(name).trim(),
      price: Number(price),
      stock: Math.max(0, Math.floor(Number(stock) || 0)),
    };
    if (barcode && String(barcode).trim() !== '') {
      payload.barcode = String(barcode).trim();
    }

    const created = await Item.create(payload);
    await publishEvent('inventory_changed', { shopId });
    return res.status(201).json({ success: true, data: created });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'Duplicate barcode for this store' });
    }
    next(error);
  }
}

export async function updateItem(req, res, next) {
  try {
    const { shopId, itemId } = req.params;
    if (req.user._id !== shopId) {
      return res.status(403).json({ success: false, message: 'Cannot modify another store inventory' });
    }
    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      return res.status(400).json({ success: false, message: 'Invalid itemId' });
    }

    const { name, price, stock, barcode } = req.body;
    const setFields = {};
    const unsetFields = {};

    if (name !== undefined) setFields.name = String(name).trim();
    if (price !== undefined) {
      if (Number(price) < 0) return res.status(400).json({ success: false, message: 'Price cannot be negative' });
      setFields.price = Number(price);
    }
    if (stock !== undefined) {
      if (Number(stock) < 0) return res.status(400).json({ success: false, message: 'Stock cannot be negative' });
      setFields.stock = Math.floor(Number(stock));
    }
    if (barcode !== undefined) {
      if (!barcode || String(barcode).trim() === '') {
        unsetFields.barcode = '';
      } else {
        setFields.barcode = String(barcode).trim();
      }
    }

    const updateDoc = {};
    if (Object.keys(setFields).length) updateDoc.$set = setFields;
    if (Object.keys(unsetFields).length) updateDoc.$unset = unsetFields;

    const updated = await Item.findOneAndUpdate({ _id: itemId, shopId }, updateDoc, { new: true }).lean();
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Item not found' });
    }

    await publishEvent('inventory_changed', { shopId });
    return res.json({ success: true, data: updated });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'Duplicate barcode for this store' });
    }
    next(error);
  }
}

export async function deleteItem(req, res, next) {
  try {
    const { shopId, itemId } = req.params;
    if (req.user._id !== shopId) {
      return res.status(403).json({ success: false, message: 'Cannot modify another store inventory' });
    }
    const deleted = await Item.findOneAndDelete({ _id: itemId, shopId }).lean();
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Item not found' });
    }

    await publishEvent('inventory_changed', { shopId });
    return res.json({ success: true, message: 'Item deleted' });
  } catch (error) {
    next(error);
  }
}

export async function scanBarcode(req, res, next) {
  try {
    const { shopId, barcode } = req.params;
    if (!mongoose.Types.ObjectId.isValid(shopId)) {
      return res.status(400).json({ success: false, message: 'Invalid shopId' });
    }

    const cleanBarcode = String(barcode || '').replace(/\s+/g, '').trim();
    if (!cleanBarcode) {
      return res.status(400).json({ success: false, message: 'Barcode is required' });
    }

    const query = {
      shopId,
      $or: [{ barcode: new RegExp(`^${escapeRegex(cleanBarcode)}$`, 'i') }],
    };

    if (/^[0-9a-fA-F]{24}$/.test(cleanBarcode)) {
      query.$or.push({ _id: cleanBarcode });
    }

    const item = await Item.findOne(query).lean();
    if (!item) {
      return res.status(404).json({ success: false, message: 'Barcode not found in store database' });
    }
    if (item.stock < 1) {
      return res.status(400).json({ success: false, message: `${item.name} is currently out of stock` });
    }

    return res.json({ success: true, data: item });
  } catch (error) {
    next(error);
  }
}

// --- Internal Service-to-Service Endpoints ---

export async function validateAndPriceItems(req, res, next) {
  try {
    const { shopId, items } = req.body;
    if (!mongoose.Types.ObjectId.isValid(shopId) || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Valid shopId and non-empty items array required' });
    }

    // Aggregate quantities per itemId in case duplicates are passed
    const qtyById = new Map();
    for (const entry of items) {
      const id = String(entry.itemId || entry.id || '').trim();
      const qty = Math.floor(Number(entry.quantity) || 0);
      if (!mongoose.Types.ObjectId.isValid(id) || qty < 1) {
        return res.status(400).json({ success: false, message: 'Invalid itemId or quantity in cart' });
      }
      qtyById.set(id, (qtyById.get(id) || 0) + qty);
    }

    const ids = Array.from(qtyById.keys());
    const dbItems = await Item.find({ _id: { $in: ids }, shopId }).lean();
    const dbMap = new Map(dbItems.map((it) => [it._id.toString(), it]));

    const validatedItems = [];
    let total = 0;

    for (const [id, quantity] of qtyById.entries()) {
      const dbItem = dbMap.get(id);
      if (!dbItem) {
        return res.status(404).json({ success: false, message: `Item ${id} does not belong to this store` });
      }
      if (dbItem.stock < quantity) {
        return res.status(409).json({
          success: false,
          message: `Insufficient stock for ${dbItem.name} (available: ${dbItem.stock}, requested: ${quantity})`,
        });
      }
      validatedItems.push({
        itemId: dbItem._id.toString(),
        name: dbItem.name,
        price: dbItem.price,
        quantity,
      });
      total += dbItem.price * quantity;
    }

    return res.json({
      success: true,
      data: {
        items: validatedItems,
        total: Math.round(total * 100) / 100,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function deductStockInternal(req, res, next) {
  try {
    const { shopId, items } = req.body;
    if (!mongoose.Types.ObjectId.isValid(shopId) || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Valid shopId and items required' });
    }

    const deducted = [];
    for (const entry of items) {
      const itemId = String(entry.itemId || '').trim();
      const quantity = Math.floor(Number(entry.quantity) || 0);
      if (!mongoose.Types.ObjectId.isValid(itemId) || quantity < 1) {
        // Compensate any prior deductions
        for (const prev of deducted) {
          await Item.updateOne({ _id: prev.itemId, shopId }, { $inc: { stock: prev.quantity } });
        }
        return res.status(400).json({ success: false, message: 'Invalid itemId or quantity' });
      }

      const updated = await Item.findOneAndUpdate(
        { _id: itemId, shopId, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } },
        { new: true }
      ).lean();

      if (!updated) {
        for (const prev of deducted) {
          await Item.updateOne({ _id: prev.itemId, shopId }, { $inc: { stock: prev.quantity } });
        }
        const existing = await Item.findOne({ _id: itemId, shopId }).select('name stock').lean();
        return res.status(409).json({
          success: false,
          message: existing
            ? `Insufficient stock for ${existing.name} (remaining: ${existing.stock})`
            : `Item ${itemId} not found`,
        });
      }

      deducted.push({ itemId, quantity });
    }

    await publishEvent('inventory_changed', { shopId });
    return res.json({ success: true, message: 'Stock deducted atomically' });
  } catch (error) {
    next(error);
  }
}

export async function restoreStockInternal(req, res, next) {
  try {
    const { shopId, items } = req.body;
    if (!mongoose.Types.ObjectId.isValid(shopId) || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Valid shopId and items required' });
    }

    for (const entry of items) {
      const itemId = String(entry.itemId || '').trim();
      const quantity = Math.floor(Number(entry.quantity) || 0);
      if (mongoose.Types.ObjectId.isValid(itemId) && quantity > 0) {
        await Item.updateOne({ _id: itemId, shopId }, { $inc: { stock: quantity } });
      }
    }

    await publishEvent('inventory_changed', { shopId });
    return res.json({ success: true, message: 'Stock restored' });
  } catch (error) {
    next(error);
  }
}
