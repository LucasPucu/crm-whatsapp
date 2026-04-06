import { prisma } from '@/lib/prisma'
import { eventBus } from '@/lib/events/bus'
import { conversationService } from './conversation.service'
import type { Message, MessageStatus, MessageType, Prisma as PrismaTypes } from '@prisma/client'

// =============================================================================
// Types
// =============================================================================

export type CreateInboundMessageInput = {
  conversationId: string
  whatsappId: string       // wamid — obrigatório para inbound
  type: MessageType
  body?: string
  mediaUrl?: string
  metadata?: PrismaTypes.InputJsonValue
}

export type CreateOutboundMessageInput = {
  conversationId: string
  type: MessageType
  body?: string
  mediaUrl?: string
  senderId: string         // Usuário que enviou — obrigatório para outbound
  metadata?: PrismaTypes.InputJsonValue
}

export type MessageHistoryFilters = {
  before?: Date            // cursor: mensagens anteriores a esta data
  limit?: number
}

// Status válidos para atualização via webhook de status da Meta
const UPDATABLE_STATUSES: ReadonlySet<MessageStatus> = new Set([
  'SENT',
  'DELIVERED',
  'READ',
  'FAILED',
])

// Progressão válida de status — PENDING < SENT < DELIVERED < READ
// FAILED é tratado à parte pois pode vir de qualquer ponto anterior a READ
const STATUS_ORDER: Record<MessageStatus, number> = {
  PENDING:   0,
  SENT:      1,
  DELIVERED: 2,
  READ:      3,
  FAILED:    -1,
}

// =============================================================================
// message.service
// =============================================================================

export const messageService = {

  // Cria uma mensagem recebida do WhatsApp e atualiza o estado da conversa.
  //
  // IDEMPOTENTE via whatsappId: se o mesmo wamid já foi processado, retorna
  // a mensagem existente sem criar duplicata. Isso cobre redeliveries do webhook.
  async createInbound(
    organizationId: string,
    input: CreateInboundMessageInput,
  ): Promise<Message> {
    // Deduplicação: verifica antes de criar para evitar erro de unique constraint
    // em fluxo normal. O @@unique([whatsappId]) no schema é a garantia final.
    const existing = await prisma.message.findUnique({
      where: { whatsappId: input.whatsappId },
    })
    if (existing) return existing

    // Valida ownership e obtém contactId em uma única query.
    // Lança erro se a conversa não existir ou não pertencer à org —
    // impede gravar mensagem em conversa de outra organização.
    const { contactId } = await assertConversationOwnership(
      organizationId,
      input.conversationId,
    )

    const message = await prisma.message.create({
      data: {
        conversationId: input.conversationId,
        direction:      'INBOUND',
        type:           input.type,
        status:         'DELIVERED',   // Inbound já chegou — status inicial é DELIVERED
        body:           input.body     ?? null,
        mediaUrl:       input.mediaUrl ?? null,
        whatsappId:     input.whatsappId,
        metadata:       input.metadata ?? undefined,
      },
    })

    // Atualiza conversa: status PENDING + unreadCount++ + lastMessageAt
    await conversationService.touchOnInbound(organizationId, input.conversationId)

    await eventBus.emit('message.received', {
      organizationId,
      messageId:      message.id,
      conversationId: input.conversationId,
      contactId,
    })

    return message
  },

  // Cria uma mensagem de saída com status PENDING.
  // O worker outbound é quem chama a API da Meta e atualiza para SENT.
  async createOutbound(
    organizationId: string,
    input: CreateOutboundMessageInput,
  ): Promise<Message> {
    // Valida ownership antes de gravar — impede envio para conversa de outra org.
    await assertConversationOwnership(organizationId, input.conversationId)

    const message = await prisma.message.create({
      data: {
        conversationId: input.conversationId,
        direction:      'OUTBOUND',
        type:           input.type,
        status:         'PENDING',
        body:           input.body     ?? null,
        mediaUrl:       input.mediaUrl ?? null,
        senderId:       input.senderId,
        metadata:       input.metadata ?? undefined,
      },
    })

    // Atualiza lastMessageAt sem incrementar unreadCount
    // (mensagem enviada pelo agente não gera "não lida" para o agente)
    await prisma.conversation.updateMany({
      where: { id: input.conversationId, organizationId },
      data:  { lastMessageAt: new Date() },
    })

    return message
  },

  // Atualiza o status de uma mensagem enviada com base no wamid.
  // Chamado pelo inbound worker ao processar webhooks de status da Meta.
  //
  // Respeita progressão de status: não volta atrás.
  // Ex: se já está READ, não volta para DELIVERED.
  //
  // organizationId é opcional: quando omitido (chamada do worker inbound, onde o
  // payload de status da Meta não carrega o phone_number_id), o organizationId é
  // resolvido internamente a partir da mensagem. A proteção de tenant é mantida
  // nos dois casos — a diferença é apenas quantas queries são feitas.
  async updateStatus(
    organizationId: string | null,
    whatsappId: string,
    newStatus: MessageStatus,
  ): Promise<void> {
    if (!UPDATABLE_STATUSES.has(newStatus)) {
      throw new Error(`Status "${newStatus}" is not a valid update target`)
    }

    const message = await prisma.message.findUnique({
      where: { whatsappId },
      select: {
        id:     true,
        status: true,
        conversation: { select: { organizationId: true } },
      },
    })

    if (!message) return  // Mensagem não encontrada — ignorar silenciosamente

    const resolvedOrgId = message.conversation.organizationId

    // Proteção de tenant: se organizationId foi passado, valida; senão, usa o resolvido
    if (organizationId !== null && resolvedOrgId !== organizationId) return

    const isValidProgression =
      newStatus === 'FAILED'
        ? message.status !== 'READ'
        : (STATUS_ORDER[newStatus] ?? -1) > (STATUS_ORDER[message.status] ?? -1)

    if (!isValidProgression) return  // Retroativo ou redundante — ignorar

    await prisma.message.update({
      where: { id: message.id },
      data:  { status: newStatus },
    })

    await eventBus.emit('message.status_updated', {
      organizationId: resolvedOrgId,
      whatsappId,
      status:    newStatus,
      timestamp: Date.now(),
    })
  },

  // Registra o wamid retornado pela Meta e marca a mensagem como SENT.
  // Chamado pelo outbound worker após envio bem-sucedido.
  // Retorna o whatsappId gravado para uso no evento message.sent.
  async markAsSent(
    organizationId: string,
    messageId: string,
    whatsappId: string,
  ): Promise<void> {
    // Verifica que a mensagem pertence à org antes de atualizar
    const message = await prisma.message.findFirst({
      where: { id: messageId, conversation: { organizationId } },
      select: { id: true },
    })
    if (!message) {
      throw new Error(`Message ${messageId} not found for organization ${organizationId}`)
    }

    await prisma.message.update({
      where: { id: messageId },
      data:  { whatsappId, status: 'SENT' },
    })

    await eventBus.emit('message.sent', {
      organizationId,
      messageId,
      conversationId: await getConversationIdFromMessage(messageId),
      whatsappId,
    })
  },

  // Marca uma mensagem como FAILED pelo ID interno.
  // Chamado pelo outbound worker quando todas as tentativas se esgotam.
  async markAsFailed(organizationId: string, messageId: string): Promise<void> {
    await prisma.message.updateMany({
      where: { id: messageId, conversation: { organizationId } },
      data:  { status: 'FAILED' },
    })
  },

  // Busca o histórico de mensagens de uma conversa em ordem cronológica inversa.
  // Usa cursor-based pagination (before) para scroll infinito no inbox.
  async listHistory(
    organizationId: string,
    conversationId: string,
    filters: MessageHistoryFilters = {},
  ): Promise<Message[]> {
    const limit = Math.min(100, Math.max(1, filters.limit ?? 50))

    // Valida ownership — impede leitura de mensagens de outra org
    await assertConversationOwnership(organizationId, conversationId)

    return prisma.message.findMany({
      where: {
        conversationId,
        ...(filters.before ? { createdAt: { lt: filters.before } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })
  },
}

// =============================================================================
// Helpers internos
// =============================================================================

async function getConversationIdFromMessage(messageId: string): Promise<string> {
  const message = await prisma.message.findUnique({
    where:  { id: messageId },
    select: { conversationId: true },
  })
  if (!message) {
    throw new Error(`Message ${messageId} not found when resolving conversationId`)
  }
  return message.conversationId
}

// Confirma que a conversa existe e pertence à organização.
// Retorna os campos necessários para evitar queries adicionais no chamador.
// Lança erro descritivo se a conversa não for encontrada ou não pertencer à org.
async function assertConversationOwnership(
  organizationId: string,
  conversationId: string,
): Promise<{ contactId: string }> {
  const conversation = await prisma.conversation.findFirst({
    where:  { id: conversationId, organizationId },
    select: { contactId: true },
  })

  if (!conversation) {
    throw new Error(
      `Conversation ${conversationId} not found for organization ${organizationId}`,
    )
  }

  return { contactId: conversation.contactId }
}
