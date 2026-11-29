const AUTH_STORE_URL = () => process.env.AUTH_STORE_SERVICE_URL || 'http://127.0.0.1:5001';
const CATALOG_INVENTORY_URL = () =>
  process.env.CATALOG_INVENTORY_SERVICE_URL || 'http://127.0.0.1:5002';

async function internalFetch(url, options = {}) {
  const internalSecret = process.env.INTERNAL_SERVICE_SECRET;
  if (!internalSecret) {
    throw new Error('INTERNAL_SERVICE_SECRET is not configured');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'x-internal-secret': internalSecret,
        ...(options.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.message || `Internal call failed (${res.status})`);
      err.statusCode = res.status;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchStoreDetails(shopId) {
  const result = await internalFetch(`${AUTH_STORE_URL()}/api/internal/stores/${shopId}`);
  return result.data;
}

export async function validateAndPriceCart(shopId, items) {
  const result = await internalFetch(`${CATALOG_INVENTORY_URL()}/api/internal/items/validate-and-price`, {
    method: 'POST',
    body: JSON.stringify({ shopId, items }),
  });
  return result.data;
}

export async function deductStoreStock(shopId, items) {
  return internalFetch(`${CATALOG_INVENTORY_URL()}/api/internal/items/deduct-stock`, {
    method: 'POST',
    body: JSON.stringify({ shopId, items }),
  });
}

export async function restoreStoreStock(shopId, items) {
  return internalFetch(`${CATALOG_INVENTORY_URL()}/api/internal/items/restore-stock`, {
    method: 'POST',
    body: JSON.stringify({ shopId, items }),
  });
}
