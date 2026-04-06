import { z } from 'zod'
import { handler } from '@/lib/api'
import { requireAuth } from '@/lib/session'
import { messageService } from '@/services/message.service'
import { getOutboundQueue } from '@/lib/queues/index'
import { prisma } from '@/lib/prisma'
import type { WhatsAppOutboundJobData } from '@/lib/queues/whatsapp-outbound.queue'

type RouteContext = { params: Promise<{ id: string }> }

const historySchema = z.object({
  before: z.string().datetime().optional(),  // ISO 8601 — cursor para paginação
  limit:  z.coerce.number().int().min(1).max(100).optional(),
})

const sendMessageSchema = z.object({
  body: z.string().min(1).max(4096).trim(),
})

// GET /api/conversations/:id/messages
// Retorna histórico de mensagens com cursor-based pagination.
export const GET = handler(async (request, context) => {
  const session = await requireAuth()
  const { id: conversationId } = await (context as RouteContext).params

  const { searchParams } = new URL(request.url)
  const params = historySchema.parse(Object.fromEntries(searchParams))

  const messages = await messageService.listHistory(
    session.organizationId,
    conversationId,
    {
      before: params.before ? new Date(params.before) : undefined,
      limit:  params.limit,
    },
  )

  return Response.json({ items: messages })
})

// POST /api/conversations/:id/messages
// Cria uma mensagem outbound e enfileira o envio via WhatsApp.
export const POST = handler(async (request, context) => {
  const session = await requireAuth()
  const { id: conversationId } = await (context as RouteContext).params

  const body = sendMessageSchema.parse(await request.json())

  // Busca o phoneNumber do contato para o job de envio
  // (necessário aqui pois o service não expõe esse dado na criação)
  const conversation = await prisma.conversation.findFirst({
    where:  { id: conversationId, organizationId: session.organizationId },
    select: { contact: { select: { phoneNumber: true } } },
  })
  if (!conversation) {
    throw new Error(`Conversation ${conversationId} not found`)
  }

  // 1. Persiste a mensagem com status PENDING
  const message = await messageService.createOutbound(session.organizationId, {
    conversationId,
    type:     'TEXT',
    body:     body.body,
    senderId: session.id,
  })

  // 2. Enfileira o envio — o worker chama a API da Meta e atualiza para SENT
  const jobData: WhatsAppOutboundJobData = {
    messageId:      message.id,
    to:             conversation.contact.phoneNumber,
    body:           body.body,
    organizationId: session.organizationId,
  }
  await getOutboundQueue().add('send', jobData, {
    jobId: `out-${message.id}`,
  })

  return Response.json(message, { status: 201 })
})
