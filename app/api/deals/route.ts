import { z } from 'zod'
import { handler } from '@/lib/api'
import { requireAuth } from '@/lib/session'
import { dealService } from '@/services/deal.service'

const createDealSchema = z.object({
  contactId:       z.string().cuid(),
  pipelineId:      z.string().cuid(),
  stageId:         z.string().cuid(),
  title:           z.string().min(1).max(200).trim(),
  value:           z.number().positive().optional(),
  currency:        z.string().length(3).default('BRL'),
  expectedCloseAt: z.string().datetime().optional().transform((v) => v ? new Date(v) : undefined),
})

// GET /api/deals — não implementado nesta fase; listagem é feita via pipeline
// POST /api/deals — cria um novo deal
export const POST = handler(async (request) => {
  const session = await requireAuth()
  const body    = createDealSchema.parse(await request.json())

  const deal = await dealService.create(session.organizationId, {
    contactId:       body.contactId,
    pipelineId:      body.pipelineId,
    stageId:         body.stageId,
    title:           body.title,
    value:           body.value,
    currency:        body.currency,
    expectedCloseAt: body.expectedCloseAt,
  })

  return Response.json(deal, { status: 201 })
})
