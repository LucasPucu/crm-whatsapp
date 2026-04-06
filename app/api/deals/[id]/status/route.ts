import { z } from 'zod'
import { handler } from '@/lib/api'
import { requireAuth } from '@/lib/session'
import { dealService } from '@/services/deal.service'

const updateStatusSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('won'),
  }),
  z.object({
    action: z.literal('lost'),
    reason: z.string().max(500).trim().optional(),
  }),
])

type RouteContext = { params: Promise<{ id: string }> }

// PATCH /api/deals/[id]/status
// Fecha o deal como ganho ou perdido.
// Idempotente: se o deal já estiver no status correto, retorna sem alterar.
export const PATCH = handler(async (request, context) => {
  const session = await requireAuth()
  const { id }  = await (context as RouteContext).params
  const body    = updateStatusSchema.parse(await request.json())

  const deal = body.action === 'won'
    ? await dealService.markWon(session.organizationId, id, session.id)
    : await dealService.markLost(session.organizationId, id, session.id, body.reason)

  return Response.json(deal)
})
