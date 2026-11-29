import Redis from 'ioredis';

export const EVENTS_CHANNEL = 'selfpie:events';

let publisher = null;
const memoryRateWindow = new Map();

export function initRedis() {
  if (!process.env.REDIS_URL) {
    console.warn('[catalog-inventory-service] REDIS_URL not set; running without Redis pub/sub');
    return null;
  }

  publisher = new Redis(process.env.REDIS_URL, {
    maxRetriesPerRequest: 3,
    lazyConnect: false,
  });

  publisher.on('connect', () => {
    console.log('[catalog-inventory-service] Connected to Redis');
  });

  publisher.on('error', (err) => {
    console.error('[catalog-inventory-service] Redis error:', err.message);
  });

  return publisher;
}

export async function publishEvent(event, payload) {
  if (!publisher || publisher.status !== 'ready') return;
  try {
    await publisher.publish(
      EVENTS_CHANNEL,
      JSON.stringify({ event, payload, timestamp: new Date().toISOString() })
    );
  } catch (err) {
    console.error(`[catalog-inventory-service] Failed to publish ${event}:`, err.message);
  }
}

export async function checkRateLimit(key, maxRequests, windowSeconds = 60) {
  if (publisher && publisher.status === 'ready') {
    try {
      const count = await publisher.incr(key);
      if (count === 1) {
        await publisher.expire(key, windowSeconds);
      }
      return { allowed: count <= maxRequests, remaining: Math.max(0, maxRequests - count) };
    } catch {
      // Fall through to memory fallback
    }
  }

  const now = Date.now();
  const entry = memoryRateWindow.get(key);
  if (!entry || now - entry.windowStart >= windowSeconds * 1000) {
    memoryRateWindow.set(key, { count: 1, windowStart: now });
    return { allowed: true, remaining: maxRequests - 1 };
  }
  entry.count += 1;
  return { allowed: entry.count <= maxRequests, remaining: Math.max(0, maxRequests - entry.count) };
}
