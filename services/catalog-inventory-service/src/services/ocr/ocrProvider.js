import { parseHandwrittenListWithGemini } from './geminiOcrProvider.js';
import { correctTextWithLora } from './loraOcrProvider.js';

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findBestCatalogMatch(correctedText, inventory) {
  const normQuery = normalizeText(correctedText);
  if (!normQuery) return null;

  const queryTokens = new Set(normQuery.split(' ').filter((t) => t.length >= 2));
  let bestItem = null;
  let bestScore = 0;

  for (const item of inventory) {
    if (item.stock < 1) continue;
    const normName = normalizeText(item.name);
    if (!normName) continue;

    if (normName === normQuery) {
      return item;
    }

    let score = 0;
    if (normName.includes(normQuery) || normQuery.includes(normName)) {
      score = Math.min(normName.length, normQuery.length) / Math.max(normName.length, normQuery.length);
      score = Math.max(score, 0.72);
    } else if (queryTokens.size > 0) {
      const nameTokens = new Set(normName.split(' ').filter((t) => t.length >= 2));
      let overlap = 0;
      for (const token of queryTokens) {
        if (nameTokens.has(token)) overlap += 1;
      }
      if (overlap > 0) {
        score = overlap / Math.max(queryTokens.size, nameTokens.size);
      }
    }

    if (score > bestScore && score >= 0.6) {
      bestScore = score;
      bestItem = item;
    }
  }

  return bestItem;
}

function normalizeOcrOutput(rawOutput, inventory) {
  const catalogById = new Map(inventory.map((item) => [item._id.toString(), item]));

  const rawMatched = Array.isArray(rawOutput)
    ? rawOutput
    : Array.isArray(rawOutput?.matched)
      ? rawOutput.matched
      : [];
  const rawUnmatched = Array.isArray(rawOutput?.unmatched) ? rawOutput.unmatched : [];

  const matchedMap = new Map();
  const unmatched = [];

  for (const entry of rawMatched) {
    const id = String(entry?.matchedId || entry?.id || '').trim();
    const qty = Math.max(1, Math.round(Number(entry?.requestedQuantity) || 1));
    const catalogItem = catalogById.get(id);

    if (!catalogItem) {
      if (entry?.name) {
        unmatched.push({
          rawText: String(entry.name),
          requestedQuantity: qty,
          reason: 'Suggested item does not exist in store catalog',
        });
      }
      continue;
    }

    if (catalogItem.stock < 1) {
      unmatched.push({
        rawText: catalogItem.name,
        requestedQuantity: qty,
        reason: 'Currently out of stock',
      });
      continue;
    }

    const existing = matchedMap.get(id);
    if (existing) {
      existing.requestedQuantity = Math.min(catalogItem.stock, existing.requestedQuantity + qty);
    } else {
      matchedMap.set(id, {
        matchedId: catalogItem._id.toString(),
        name: catalogItem.name,
        requestedQuantity: Math.min(catalogItem.stock, qty),
        price: catalogItem.price,
        stock: catalogItem.stock,
      });
    }
  }

  for (const item of rawUnmatched) {
    const rawText = String(item?.rawText || item?.name || '').trim();
    if (!rawText) continue;
    unmatched.push({
      rawText,
      requestedQuantity: Math.max(1, Math.round(Number(item?.requestedQuantity) || 1)),
      reason: String(item?.reason || 'Not found in store catalog'),
    });
  }

  return { matchedMap, unmatched };
}

async function recoverUnmatchedWithLora(matchedMap, unmatched, inventory) {
  const provider = (process.env.OCR_PROVIDER || 'gemini').toLowerCase();
  const loraUrl = String(process.env.LORA_OCR_URL || '').trim();

  if (provider !== 'custom_lora' || !loraUrl || unmatched.length === 0) {
    return unmatched;
  }

  const remainingUnmatched = [];

  for (const item of unmatched) {
    const loraResult = await correctTextWithLora(item.rawText);
    if (!loraResult?.corrected) {
      remainingUnmatched.push(item);
      continue;
    }

    const catalogMatch = findBestCatalogMatch(loraResult.corrected, inventory);
    if (!catalogMatch) {
      remainingUnmatched.push({
        ...item,
        reason: `${item.reason} (OCR corrected: "${loraResult.corrected}")`,
      });
      continue;
    }

    const id = catalogMatch._id.toString();
    const existing = matchedMap.get(id);
    if (existing) {
      existing.requestedQuantity = Math.min(
        catalogMatch.stock,
        existing.requestedQuantity + item.requestedQuantity
      );
    } else {
      matchedMap.set(id, {
        matchedId: id,
        name: catalogMatch.name,
        requestedQuantity: Math.min(catalogMatch.stock, item.requestedQuantity),
        price: catalogMatch.price,
        stock: catalogMatch.stock,
        correctedFrom: item.rawText,
      });
    }
  }

  return remainingUnmatched;
}

export async function matchShoppingList(imageBuffer, inventory, mimeType = 'image/jpeg') {
  const catalog = inventory.map((item) => ({
    id: item._id.toString(),
    name: item.name,
    price: item.price,
    stock: item.stock,
  }));

  const rawResult = await parseHandwrittenListWithGemini(imageBuffer, catalog, mimeType);
  const { matchedMap, unmatched } = normalizeOcrOutput(rawResult, inventory);
  const finalUnmatched = await recoverUnmatchedWithLora(matchedMap, unmatched, inventory);

  return {
    matched: Array.from(matchedMap.values()),
    unmatched: finalUnmatched,
  };
}
