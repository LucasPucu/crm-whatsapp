import { prisma } from '@/lib/prisma'
import { eventBus } from '@/lib/events/bus'
import { Prisma } from '@prisma/client'
import type { Conversation, ConversationStatus } from '@prisma/client'

// =============================================================================
// Types
// =============================================================================

// Status que representam uma conversa "ativa" (não finalizada)
export const ACTIVE_STATUSES = ['OPEN', 'PENDING'] as const
export type ActiveStatus = (typeof ACTIVE_STATUSES)[number]

export type ConversationFilters = {
  status?: ConversationStatus
  assignedToId?: string | null   // null = sem atribuição
  contactId?: string
  page?: number
  pageSize?: number
}

export type ConversationListResult = {
  items: ConversationWithContact[]
  total: number
  page: number
  pageSize: number
}

// Shape padrão retornado nas listagens — inclui dados do contato para o inbox
const conversationWithContactSelect = {
  id: true,
  organizationId: true,
  contactId: true,
  assignedToId: true,
  status: true,
  unreadCount: true,
  lastMessageAt: true,
  createdAt: true,
  updatedAt: true,
  contact: {
    select: { id: true, name: true, phoneNumber: true, avatarUrl: true, company: true },
  },
} satisfies Prisma.ConversationSelect

export type ConversationWithContact = Prisma.ConversationGetPayload<{
  select: typeof conversationWithContactSelect
}>

// =============================================================================
// conversation.service
// =============================================================================

export const conversationService = {

  // Busca uma conversa pelo ID dentro da organização.
  async findById(
    organizationId: string,
    id: string,
  ): Promise<ConversationWithContact | null> {
    return prisma.conversation.findFirst({
      where: { id, organizationId },
      select: conversationWithContactSelect,
    })
  },

  // Lista conversas com filtros opcionais e paginação.
  // Ordenadas por lastMessageAt desc — mesma lógica do inbox.
  async list(
    organizationId: string,
    filters: ConversationFilters = {},
  ): Promise<ConversationListResult> {
    const page     = Math.max(1, filters.page ?? 1)
    const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 25))
    const skip     = (page - 1) * pageSize

    const where: Prisma.ConversationWhereInput = { organizationId }

    if (filters.status) {
      where.status = filters.status
    }

    // assignedToId: null significa explicitamente "sem atribuição"
    // undefined significa "não filtrar"
    if (filters.assignedToId !== undefined) {
      where.assignedToId = filters.assignedToId ?? null
    }

    if (filters.contactId) {
      where.contactId = filters.contactId
    }

    const [items, total] = await prisma.$transaction([
      prisma.conversation.findMany({
        where,
        select: conversationWithContactSelect,
        orderBy: { lastMessageAt: 'desc' },
        skip,
        take: pageSize,
      }),
      prisma.conversation.count({ where }),
    ])

    return { items, total, page, pageSize }
  },

  // Retorna a conversa ativa do contato, se existir.
  async findActiveByContact(
    organizationId: string,
    contactId: string,
  ): Promise<Conversation | null> {
    return prisma.conversation.findFirst({
      where: {
        organizationId,
        contactId,
        status: { in: [...ACTIVE_STATUSES] },
      },
    })
  },

  // Busca conversa ativa do contato. Se não existir, cria.
  // Trata race condition com o partial unique index (P2002):
  // se dois processos tentarem criar simultaneamente, o perdedor
  // busca a conversa criada pelo vencedor.
  async findOrCreate(
    organizationId: string,
    contactId: string,
  ): Promise<{ conversation: Conversation; created: boolean }> {
    const existing = await conversationService.findActiveByContact(organizationId, contactId)
    if (existing) {
      return { conversation: existing, created: false }
    }

    try {
      const conversation = await prisma.conversation.create({
        data: {
          organizationId,
          contactId,
          status: 'PENDING',
          lastMessageAt: new Date(),
        },
      })

      await eventBus.emit('conversation.created', {
        organizationId,
        conversationId: conversation.id,
        contactId,
      })

      return { conversation, created: true }
    } catch (err: unknown) {
      // O partial unique index disparou: outro processo criou a conversa primeiro
      if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== 'P2002') {
        throw err
      }

      const conversation = await conversationService.findActiveByContact(organizationId, contactId)
      if (!conversation) {
        // Não deveria ocorrer: P2002 garante que existe uma
        throw new Error(`P2002 raised but no active conversation found for contact ${contactId}`)
      }

      return { conversation, created: false }
    }
  },

  // Atribui uma conversa a um usuário da organização.
  // assignedByUserId: quem está fazendo a atribuição (para auditoria).
  // userId: a quem a conversa está sendo atribuída.
  async assign(
    organizationId: string,
    conversationId: string,
    userId: string,
    assignedByUserId: string,
  ): Promise<Conversation> {
    const conversation = await prisma.conversation.findFirst({
      where: { id: conversationId, organizationId },
    })
    if (!conversation) {
      throw new Error(`Conversation ${conversationId} not found`)
    }

    const updated = await prisma.conversation.update({
      where: { id: conversationId },
      data: {
        assignedToId: userId,
        // Muda de PENDING para OPEN quando recebe atribuição
        status: conversation.status === 'PENDING' ? 'OPEN' : conversation.status,
      },
    })

    await eventBus.emit('conversation.assigned', {
      organizationId,
      conversationId,
      userId,
      previousUserId:   conversation.assignedToId,
      assignedByUserId,
    })

    return updated
  },

  // Marca uma conversa como resolvida e zera o contador de não lidas.
  async resolve(
    organizationId: string,
    conversationId: string,
    resolvedByUserId: string,
  ): Promise<Conversation> {
    const conversation = await prisma.conversation.findFirst({
      where: { id: conversationId, organizationId },
    })
    if (!conversation) {
      throw new Error(`Conversation ${conversationId} not found`)
    }
    if (conversation.status === 'RESOLVED') {
      return conversation // Idempotente — já estava resolvida
    }

    const updated = await prisma.conversation.update({
      where: { id: conversationId },
      data: { status: 'RESOLVED', unreadCount: 0 },
    })

    await eventBus.emit('conversation.resolved', {
      organizationId,
      conversationId,
      resolvedByUserId,
    })

    return updated
  },

  // Atualiza lastMessageAt, incrementa unreadCount e garante status PENDING.
  // Chamado pelo messageService após cada mensagem inbound.
  // Usa updateMany com organizationId para garantir isolamento de tenant —
  // se a conversa não pertencer à org, nenhuma linha é afetada (sem erro, sem vazamento).
  async touchOnInbound(organizationId: string, conversationId: string): Promise<void> {
    await prisma.conversation.updateMany({
      where: { id: conversationId, organizationId },
      data: {
        lastMessageAt: new Date(),
        status: 'PENDING',
        unreadCount: { increment: 1 },
      },
    })
  },

  // Zera o contador de não lidas — chamado quando o agente abre a conversa.
  async markAsRead(organizationId: string, conversationId: string): Promise<void> {
    await prisma.conversation.updateMany({
      where: { id: conversationId, organizationId },
      data: { unreadCount: 0 },
    })
  },
}
