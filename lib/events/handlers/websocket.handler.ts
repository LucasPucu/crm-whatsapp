import type { Server as SocketIOServer } from 'socket.io'
import { eventBus } from '@/lib/events/bus'

// =============================================================================
// WebSocket Handler
//
// Responsabilidade: fazer broadcast de eventos de domínio para os clientes
// conectados via Socket.io.
//
// A instância do servidor é injetada via setSocketServer() pelo server.ts
// na inicialização. Antes disso, todas as chamadas a broadcastToOrg/User
// são no-ops (io === null).
// =============================================================================

let io: SocketIOServer | null = null

export function setSocketServer(socketServer: SocketIOServer): void {
  io = socketServer
  console.log('[WebSocketHandler] Socket.io server registered')
}

// Emite um evento para todos os sockets de uma organização
// Room pattern: 'org:{organizationId}'
function broadcastToOrg(organizationId: string, event: string, data: unknown): void {
  if (!io) return
  io.to(`org:${organizationId}`).emit(event, data)
}

// Emite para um usuário específico
// Room pattern: 'user:{userId}'
function broadcastToUser(userId: string, event: string, data: unknown): void {
  if (!io) return
  io.to(`user:${userId}`).emit(event, data)
}

export function registerWebSocketHandler(): void {
  // Nova mensagem recebida → atualiza inbox de todos os agentes da org
  eventBus.on('message.received', (payload) => {
    broadcastToOrg(payload.organizationId, 'message:new', {
      messageId:      payload.messageId,
      conversationId: payload.conversationId,
      contactId:      payload.contactId,
    })
  })

  // Status de mensagem atualizado → atualiza indicadores de entrega/leitura
  eventBus.on('message.status_updated', (payload) => {
    broadcastToOrg(payload.organizationId, 'message:status', {
      whatsappId: payload.whatsappId,
      status:     payload.status,
    })
  })

  // Conversa atribuída → notifica o agente específico + broadcast geral
  eventBus.on('conversation.assigned', (payload) => {
    broadcastToUser(payload.userId, 'conversation:assigned', {
      conversationId: payload.conversationId,
    })
    broadcastToOrg(payload.organizationId, 'conversation:updated', {
      conversationId: payload.conversationId,
    })
  })

  // Conversa resolvida → remove do inbox ativo
  eventBus.on('conversation.resolved', (payload) => {
    broadcastToOrg(payload.organizationId, 'conversation:resolved', {
      conversationId: payload.conversationId,
    })
  })

  // Deal moveu de estágio → atualiza kanban
  eventBus.on('deal.stage_changed', (payload) => {
    broadcastToOrg(payload.organizationId, 'deal:stage_changed', {
      dealId:      payload.dealId,
      fromStageId: payload.fromStageId,
      toStageId:   payload.toStageId,
    })
  })

  console.log('[WebSocketHandler] Registered for 5 events')
}
