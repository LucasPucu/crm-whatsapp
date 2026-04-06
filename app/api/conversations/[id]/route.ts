import { handler } from '@/lib/api'
import { requireAuth } from '@/lib/session'
import { conversationService } from '@/services/conversation.service'

type RouteContext = { params: Promise<{ id: string }> }

// GET /api/conversations/:id
// Retorna uma conversa com dados do contato.
export const GET = handler(async (_request, context) => {
  const session = await requireAuth()
  const { id } = await (context as RouteContext).params

  const conversation = await conversationService.findById(session.organizationId, id)
  if (!conversation) {
    throw new Error(`Conversation ${id} not found`)
  }

  return Response.json(conversation)
})
