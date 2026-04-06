import { prisma } from '@/lib/prisma'
import { eventBus } from '@/lib/events/bus'
import type { DomainEventName, DomainEventMap } from '@/lib/events/types'
import type { AuditAction } from '@prisma/client'

// Mapeamento de evento → ação de auditoria e entidade afetada
type AuditRule = {
  action: AuditAction
  entityType: string
  getEntityId: (payload: any) => string
  getOrganizationId: (payload: any) => string
  // userId é null para eventos do sistema (ex: webhook recebido)
  getUserId?: (payload: any) => string | null
}

const AUDIT_RULES: Partial<Record<DomainEventName, AuditRule>> = {
  'contact.created': {
    action: 'CREATED',
    entityType: 'Contact',
    getEntityId: (p) => p.contactId,
    getOrganizationId: (p) => p.organizationId,
  },

  'conversation.assigned': {
    action: 'ASSIGNED',
    entityType: 'Conversation',
    getEntityId: (p) => p.conversationId,
    getOrganizationId: (p) => p.organizationId,
    getUserId: (p) => p.userId,
  },

  'conversation.resolved': {
    action: 'STATUS_CHANGED',
    entityType: 'Conversation',
    getEntityId: (p) => p.conversationId,
    getOrganizationId: (p) => p.organizationId,
    getUserId: (p) => p.resolvedByUserId,
  },

  'message.received': {
    action: 'MESSAGE_RECEIVED',
    entityType: 'Message',
    getEntityId: (p) => p.messageId,
    getOrganizationId: (p) => p.organizationId,
    getUserId: () => null, // sistema, não usuário
  },

  'message.sent': {
    action: 'MESSAGE_SENT',
    entityType: 'Message',
    getEntityId: (p) => p.messageId,
    getOrganizationId: (p) => p.organizationId,
  },

  'deal.stage_changed': {
    action: 'STAGE_CHANGED',
    entityType: 'Deal',
    getEntityId: (p) => p.dealId,
    getOrganizationId: (p) => p.organizationId,
    getUserId: (p) => p.changedByUserId,
  },

  'deal.won': {
    action: 'STATUS_CHANGED',
    entityType: 'Deal',
    getEntityId: (p) => p.dealId,
    getOrganizationId: (p) => p.organizationId,
    getUserId: (p) => p.closedByUserId,
  },

  'deal.lost': {
    action: 'STATUS_CHANGED',
    entityType: 'Deal',
    getEntityId: (p) => p.dealId,
    getOrganizationId: (p) => p.organizationId,
    getUserId: (p) => p.closedByUserId,
  },

  'task.completed': {
    action: 'STATUS_CHANGED',
    entityType: 'Task',
    getEntityId: (p) => p.taskId,
    getOrganizationId: (p) => p.organizationId,
    getUserId: (p) => p.completedByUserId,
  },
}

// Processa um evento e grava o AuditLog correspondente
async function handle<T extends DomainEventName>(
  event: T,
  payload: DomainEventMap[T],
): Promise<void> {
  const rule = AUDIT_RULES[event]
  if (!rule) return // Evento sem regra de auditoria — ignorar

  await prisma.auditLog.create({
    data: {
      organizationId: rule.getOrganizationId(payload),
      action: rule.action,
      entityType: rule.entityType,
      entityId: rule.getEntityId(payload),
      userId: rule.getUserId ? rule.getUserId(payload) : null,
    },
  }).catch((err: unknown) => {
    // Falha de audit log não deve derrubar o fluxo principal,
    // mas precisa ser visível para debugging operacional.
    console.error(
      `[AuditHandler] Failed to write log for event "${event}" on ${rule.entityType}:`,
      err,
    )
  })
}

// Registra o handler para todos os eventos mapeados
export function registerAuditHandler(): void {
  const events = Object.keys(AUDIT_RULES) as DomainEventName[]

  for (const event of events) {
    eventBus.on(event, (payload) => handle(event, payload as any))
  }

  console.log(`[AuditHandler] Registered for ${events.length} events`)
}
