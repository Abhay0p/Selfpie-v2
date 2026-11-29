import Redis from 'ioredis';

export const EVENTS_CHANNEL = 'selfpie:events';

let publisher = null;

export function initRedis() {
  if (!process.env.REDIS_URL) {
    console.warn('[order-payment-service] REDIS_URL not set; running without Redis pub/sub');
    return null;
  }

  publisher = new Redis(process.env.REDIS_URL, {
    maxRetriesPerRequest: 3,
    lazyConnect: false,
  });

  publisher.on('connect', () => {
    console.log('[order-payment-service] Connected to Redis');
  });

  publisher.on('error', (err) => {
    console.error('[order-payment-service] Redis error:', err.message);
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
    console.error(`[order-payment-service] Failed to publish ${event}:`, err.message);
  }
}
