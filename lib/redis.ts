import Redis from 'ioredis'

if (!process.env.REDIS_URL) {
  throw new Error('REDIS_URL is not defined')
}

// Cliente principal — usado para operações gerais e Pub/Sub de subscribe
const globalForRedis = globalThis as unknown as {
  redis: Redis | undefined
  redisSub: Redis | undefined
}

// Cliente de leitura/escrita geral
export const redis: Redis =
  globalForRedis.redis ??
  new Redis(process.env.REDIS_URL, {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    lazyConnect: false,
  })

// Cliente dedicado para subscribe (ioredis não permite misturar subscribe + comandos normais)
export const redisSub: Redis =
  globalForRedis.redisSub ??
  new Redis(process.env.REDIS_URL, {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    lazyConnect: false,
  })

if (process.env.NODE_ENV !== 'production') {
  globalForRedis.redis = redis
  globalForRedis.redisSub = redisSub
}

redis.on('error', (err) => console.error('[Redis] Client error:', err))
redisSub.on('error', (err) => console.error('[Redis] Sub error:', err))

// Helper: cria uma nova conexão para uso em workers BullMQ
// BullMQ exige conexões independentes — não pode reusar o singleton
export function createRedisConnection(): Redis {
  return new Redis(process.env.REDIS_URL!, {
    maxRetriesPerRequest: null, // Obrigatório para BullMQ workers
    enableReadyCheck: false,
  })
}
