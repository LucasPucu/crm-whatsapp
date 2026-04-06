import { prisma } from '@/lib/prisma'
import { redis } from '@/lib/redis'

// =============================================================================
// GET /api/health
//
// Endpoint de health check para monitoramento e process managers.
// Verificações:
//   - banco: executa SELECT 1 via Prisma
//   - redis: executa PING via ioredis
//
// Respostas:
//   200 { status: "ok",      latency: { db: Nms, redis: Nms } }
//   503 { status: "degraded", checks: { db: "ok"|"error", redis: "ok"|"error" } }
//
// Rota pública — sem autenticação. Não expõe dados internos.
// =============================================================================

type CheckResult = 'ok' | 'error'

async function checkDatabase(): Promise<{ result: CheckResult; ms: number }> {
  const start = Date.now()
  try {
    await prisma.$queryRaw`SELECT 1`
    return { result: 'ok', ms: Date.now() - start }
  } catch {
    return { result: 'error', ms: Date.now() - start }
  }
}

async function checkRedis(): Promise<{ result: CheckResult; ms: number }> {
  const start = Date.now()
  try {
    const pong = await redis.ping()
    return { result: pong === 'PONG' ? 'ok' : 'error', ms: Date.now() - start }
  } catch {
    return { result: 'error', ms: Date.now() - start }
  }
}

export async function GET(): Promise<Response> {
  const [db, redisCheck] = await Promise.all([
    checkDatabase(),
    checkRedis(),
  ])

  const healthy = db.result === 'ok' && redisCheck.result === 'ok'

  const body = {
    status:  healthy ? 'ok' : 'degraded',
    checks:  { db: db.result, redis: redisCheck.result },
    latency: { db: db.ms,     redis: redisCheck.ms },
  }

  return Response.json(body, { status: healthy ? 200 : 503 })
}
