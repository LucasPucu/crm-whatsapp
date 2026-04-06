import { prisma } from '@/lib/prisma'
import { eventBus } from '@/lib/events/bus'

// =============================================================================
// Notification Handler
//
// Responsabilidade: gerar notificações internas para usuários com base em
// eventos de domínio.
//
// STUB: A tabela Notification não existe ainda no schema. Quando for
// adicionada, as funções `createNotification` e `getRecipient` serão
// implementadas. O handler já está registrado e pronto.
// =============================================================================

// TODO: adicionar model Notification ao schema.prisma quando necessário:
// campos sugeridos: id, organizationId, userId, title, body, read, link, createdAt

type NotificationInput = {
  organizationId: string
  userId: string
  title: string
  body: string
  link?: string
}

// Stub: será implementado quando o modelo Notification existir no schema
async function createNotification(input: NotificationInput): Promise<void> {
  // await prisma.notification.create({ data: input })
  console.log('[NotificationHandler] notification (stub):', input.title, '→', input.userId)
}

// Busca o agente responsável por uma conversa
async function getConversationAssignee(conversationId: string): Promise<string | null> {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: { assignedToId: true },
  })
  return conversation?.assignedToId ?? null
}

export function registerNotificationHandler(): void {
  // Nova mensagem recebida → notifica o agente atribuído à conversa
  eventBus.on('message.received', async (payload) => {
    const assigneeId = await getConversationAssignee(payload.conversationId)
    if (!assigneeId) return // Conversa não atribuída — sem notificação direcionada

    await createNotification({
      organizationId: payload.organizationId,
      userId: assigneeId,
      title: 'Nova mensagem',
      body: 'Você recebeu uma nova mensagem no WhatsApp.',
      link: `/inbox/${payload.conversationId}`,
    })
  })

  // Conversa atribuída → notifica o novo agente
  eventBus.on('conversation.assigned', async (payload) => {
    await createNotification({
      organizationId: payload.organizationId,
      userId: payload.userId,
      title: 'Conversa atribuída',
      body: 'Uma conversa foi atribuída a você.',
      link: `/inbox/${payload.conversationId}`,
    })
  })

  // Tarefa criada com atribuição → notifica o responsável
  eventBus.on('task.created', async (payload) => {
    if (!payload.assignedToUserId) return

    await createNotification({
      organizationId: payload.organizationId,
      userId: payload.assignedToUserId,
      title: 'Nova tarefa atribuída',
      body: 'Você recebeu uma nova tarefa.',
      link: `/tasks`,
    })
  })

  // Tarefa vencida → lembra o responsável
  eventBus.on('task.overdue', async (payload) => {
    if (!payload.assignedToUserId) return

    await createNotification({
      organizationId: payload.organizationId,
      userId: payload.assignedToUserId,
      title: 'Tarefa em atraso',
      body: 'Uma tarefa sob sua responsabilidade está vencida.',
      link: `/tasks`,
    })
  })

  console.log('[NotificationHandler] Registered for 4 events')
}
