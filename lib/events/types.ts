import type { MessageStatus } from '@prisma/client'

// =============================================================================
// Mapa canônico de todos os eventos de domínio do sistema
// Formato de chave: 'entidade.acao'
// Cada evento tem um payload fortemente tipado
// =============================================================================

export type DomainEventMap = {
  // ─── Contatos ─────────────────────────────────────────────────────────────
  'contact.created': {
    organizationId: string
    contactId: string
    phoneNumber: string
  }

  // ─── Conversas ────────────────────────────────────────────────────────────
  'conversation.created': {
    organizationId: string
    conversationId: string
    contactId: string
  }

  'conversation.assigned': {
    organizationId: string
    conversationId: string
    userId: string             // quem foi atribuído
    previousUserId: string | null
    assignedByUserId: string   // quem fez a atribuição — necessário para auditoria
  }

  'conversation.resolved': {
    organizationId: string
    conversationId: string
    resolvedByUserId: string
  }

  // ─── Mensagens ────────────────────────────────────────────────────────────
  'message.received': {
    organizationId: string
    messageId: string
    conversationId: string
    contactId: string
  }

  'message.sent': {
    organizationId: string
    messageId: string
    conversationId: string
    whatsappId: string   // wamid retornado pela Meta
  }

  'message.status_updated': {
    organizationId: string
    whatsappId: string   // identifica a mensagem no banco
    status: MessageStatus
    timestamp: number    // unix timestamp enviado pela Meta
  }

  // ─── Pipeline ─────────────────────────────────────────────────────────────
  'deal.created': {
    organizationId: string
    dealId: string
    contactId: string
    pipelineId: string
    stageId: string
  }

  'deal.stage_changed': {
    organizationId: string
    dealId: string
    fromStageId: string
    toStageId: string
    changedByUserId: string
  }

  'deal.won': {
    organizationId: string
    dealId: string
    closedByUserId: string
  }

  'deal.lost': {
    organizationId: string
    dealId: string
    closedByUserId: string
    reason?: string
  }

  // ─── Tarefas ──────────────────────────────────────────────────────────────
  'task.created': {
    organizationId: string
    taskId: string
    assignedToUserId: string | null
  }

  'task.completed': {
    organizationId: string
    taskId: string
    completedByUserId: string
  }

  'task.overdue': {
    organizationId: string
    taskId: string
    assignedToUserId: string | null
  }
}

// Tipo auxiliar: nome de qualquer evento válido
export type DomainEventName = keyof DomainEventMap

// Tipo auxiliar: payload de um evento específico
export type DomainEventPayload<T extends DomainEventName> = DomainEventMap[T]

// Envelope completo que trafega no Redis Pub/Sub
export type DomainEventEnvelope<T extends DomainEventName = DomainEventName> = {
  event: T
  payload: DomainEventMap[T]
  occurredAt: string   // ISO 8601
}
