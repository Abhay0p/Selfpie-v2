import Redis from 'ioredis';

export const EVENTS_CHANNEL = 'selfpie:events';

export function createRedisClients() {
  const redisUrl = String(process.env.REDIS_URL || '').trim();
  if (!redisUrl) {
    console.warn('[realtime-service] REDIS_URL not set; running single-instance in-memory mode');
    return {
      pubClient: null,
      subClient: null,
      eventSubClient: null,
      getState: () => ({ status: 'disabled', lastError: null }),
    };
  }

  let status = 'connecting';
  let lastError = null;

  const baseOptions = {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    retryStrategy: (times) => Math.min(times * 1000, 10000),
  };

  const pubClient = new Redis(redisUrl, baseOptions);
  const subClient = pubClient.duplicate();
  const eventSubClient = pubClient.duplicate();

  const updateReadyState = () => {
    if (
      pubClient.status === 'ready' &&
      subClient.status === 'ready' &&
      eventSubClient.status === 'ready'
    ) {
      status = 'ready';
      lastError = null;
    }
  };

  for (const [label, client] of [
    ['pub', pubClient],
    ['adapter-sub', subClient],
    ['events-sub', eventSubClient],
  ]) {
    client.on('ready', () => {
      console.log(`[realtime-service] Redis ${label} ready`);
      updateReadyState();
    });
    client.on('close', () => {
      if (status === 'ready') status = 'connecting';
    });
    client.on('error', (err) => {
      status = 'error';
      lastError = err.message;
      console.error(`[realtime-service] Redis ${label} error:`, err.message);
    });
  }

  return {
    pubClient,
    subClient,
    eventSubClient,
    getState: () => ({ status, lastError }),
  };
}
