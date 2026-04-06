import { z } from 'zod'
import { handler } from '@/lib/api'
import { requireAuth } from '@/lib/session'
import { conversationService } from '@/services/conversation.service'

type RouteContext = { params: Promise<{ id: string }> }

const assignSchema = z.object({
  userId: z.string().cuid(),
})

// PATCH /api/conversations/:id/assign
// Atribui a conversa a um usuário da organização.
// Qualquer agente pode atribuir — se precisar restringir a MANAGER/ADMIN,
// substituir requireAuth() por requireRole('MANAGER').
export const PATCH = handler(async (request, context) => {
  const session = await requireAuth()
  const { id: conversationId } = await (context as RouteContext).params

  const body = assignSchema.parse(await request.json())

  const conversation = await conversationService.assign(
    session.organizationId,
    conversationId,
    body.userId,
    session.id,   // assignedByUserId — quem está fazendo a atribuição
  )

  return Response.json(conversation)
})
