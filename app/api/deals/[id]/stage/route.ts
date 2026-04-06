import { z } from 'zod'
import { handler } from '@/lib/api'
import { requireAuth } from '@/lib/session'
import { dealService } from '@/services/deal.service'

const moveStageSchema = z.object({
  stageId: z.string().cuid(),
})

type RouteContext = { params: Promise<{ id: string }> }

// PATCH /api/deals/[id]/stage
// Move o deal para o estágio especificado dentro do mesmo pipeline.
export const PATCH = handler(async (request, context) => {
  const session = await requireAuth()
  const { id }  = await (context as RouteContext).params
  const body    = moveStageSchema.parse(await request.json())

  const deal = await dealService.moveToStage(
    session.organizationId,
    id,
    body.stageId,
    session.id,
  )

  return Response.json(deal)
})
