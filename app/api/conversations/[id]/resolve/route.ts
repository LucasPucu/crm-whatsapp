import { handler } from '@/lib/api'
import { requireAuth } from '@/lib/session'
import { conversationService } from '@/services/conversation.service'

type RouteContext = { params: Promise<{ id: string }> }

// PATCH /api/conversations/:id/resolve
// Marca a conversa como resolvida e zera unreadCount.
// Idempotente: se já estiver RESOLVED, retorna o estado atual sem erro.
export const PATCH = handler(async (_request, context) => {
  const session = await requireAuth()
  const { id: conversationId } = await (context as RouteContext).params

  const conversation = await conversationService.resolve(
    session.organizationId,
    conversationId,
    session.id,   // resolvedByUserId — para auditoria
  )

  return Response.json(conversation)
})
