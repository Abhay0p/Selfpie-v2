import Redis from 'ioredis';

export const EVENTS_CHANNEL = 'selfpie:events';

export async function createRedisClients() {
  if (!process.env.REDIS_URL) {
    console.warn('[realtime-service] REDIS_URL not set; running single-instance in-memory mode');
    return null;
  }

  const pubClient = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 3 });
  const subClient = pubClient.duplicate();
  const eventSubClient = pubClient.duplicate();

  for (const [label, client] of [
    ['pub', pubClient],
    ['adapter-sub', subClient],
    ['events-sub', eventSubClient],
  ]) {
    client.on('error', (err) => {
      console.error(`[realtime-service] Redis ${label} error:`, err.message);
    });
  }

  await Promise.all([
    new Promise((resolve) => (pubClient.status === 'ready' ? resolve() : pubClient.once('ready', resolve))),
    new Promise((resolve) => (subClient.status === 'ready' ? resolve() : subClient.once('ready', resolve))),
    new Promise((resolve) =>
      eventSubClient.status === 'ready' ? resolve() : eventSubClient.once('ready', resolve)
    ),
  ]);

  console.log('[realtime-service] Connected Redis pub/sub & adapter clients');
  return { pubClient, subClient, eventSubClient };
}
