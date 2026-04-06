import { z } from 'zod'
import { handler } from '@/lib/api'
import { requireAuth } from '@/lib/session'
import { conversationService } from '@/services/conversation.service'

const filtersSchema = z.object({
  status:       z.enum(['OPEN', 'PENDING', 'RESOLVED', 'ARCHIVED']).optional(),
  assignedToId: z.string().cuid().optional(),
  unassigned:   z.enum(['true']).optional(),  // ?unassigned=true → assignedToId: null
  page:         z.coerce.number().int().min(1).optional(),
  pageSize:     z.coerce.number().int().min(1).max(100).optional(),
})

// GET /api/conversations
// Lista conversas da organização com filtros e paginação.
export const GET = handler(async (request) => {
  const session = await requireAuth()

  const { searchParams } = new URL(request.url)
  const params = filtersSchema.parse(Object.fromEntries(searchParams))

  const result = await conversationService.list(session.organizationId, {
    status:       params.status,
    // unassigned=true sobrescreve assignedToId: filtra apenas sem atribuição
    assignedToId: params.unassigned === 'true' ? null : params.assignedToId,
    page:         params.page,
    pageSize:     params.pageSize,
  })

  return Response.json(result)
})
