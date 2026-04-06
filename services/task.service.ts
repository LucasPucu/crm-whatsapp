import { prisma } from '@/lib/prisma'
import { eventBus } from '@/lib/events/bus'
import { Prisma } from '@prisma/client'
import type { Task, TaskStatus, TaskPriority } from '@prisma/client'

// =============================================================================
// Types
// =============================================================================

export type CreateTaskInput = {
  title:        string
  description?: string
  priority?:    TaskPriority
  dueAt?:       Date
  assignedToId?: string
  contactId?:   string
  dealId?:      string
}

export type TaskFilters = {
  status?:      TaskStatus
  assignedToId?: string
  contactId?:   string
  dealId?:      string
}

// Shape retornado nas listagens — inclui vínculos opcionais para exibição
const taskWithRelationsSelect = {
  id:             true,
  organizationId: true,
  title:          true,
  description:    true,
  status:         true,
  priority:       true,
  dueAt:          true,
  completedAt:    true,
  contactId:      true,
  dealId:         true,
  assignedToId:   true,
  createdById:    true,
  createdAt:      true,
  updatedAt:      true,
  contact: {
    select: { id: true, name: true, phoneNumber: true },
  },
  deal: {
    select: { id: true, title: true },
  },
  assignedTo: {
    select: { id: true, name: true },
  },
} satisfies Prisma.TaskSelect

export type TaskWithRelations = Prisma.TaskGetPayload<{
  select: typeof taskWithRelationsSelect
}>

export type TaskListResult = {
  pending:   TaskWithRelations[]
  done:      TaskWithRelations[]   // últimas 10 concluídas
  doneTotal: number
}

// =============================================================================
// Helpers internos
// =============================================================================

async function assertTaskOwnership(organizationId: string, taskId: string): Promise<void> {
  const exists = await prisma.task.findFirst({
    where:  { id: taskId, organizationId },
    select: { id: true },
  })
  if (!exists) throw new Error(`Task ${taskId} not found`)
}

// =============================================================================
// task.service
// =============================================================================

export const taskService = {

  // Lista tarefas da organização separadas por status.
  // Pendentes: ordenadas por prioridade desc + dueAt asc (nulls por último).
  // Concluídas: últimas 10, para histórico recente — sem paginar nesta fase.
  async list(
    organizationId: string,
    filters: TaskFilters = {},
  ): Promise<TaskListResult> {
    const where: Prisma.TaskWhereInput = { organizationId }

    if (filters.assignedToId) where.assignedToId = filters.assignedToId
    if (filters.contactId)    where.contactId    = filters.contactId
    if (filters.dealId)       where.dealId       = filters.dealId

    const [pending, done, doneTotal] = await prisma.$transaction([
      // Pendentes: todas, sem limite — agente precisa ver sua lista completa
      prisma.task.findMany({
        where:   { ...where, status: 'PENDING' },
        select:  taskWithRelationsSelect,
        orderBy: [
          // HIGH primeiro, LOW por último
          { priority: 'desc' },
          // Vencidas primeiro entre as com data; sem data por último
          { dueAt: { sort: 'asc', nulls: 'last' } },
          { createdAt: 'asc' },
        ],
      }),
      // Concluídas: últimas 10 para histórico compacto
      prisma.task.findMany({
        where:   { ...where, status: 'DONE' },
        select:  taskWithRelationsSelect,
        orderBy: { completedAt: 'desc' },
        take:    10,
      }),
      // Total de concluídas para mostrar "ver todas" se houver mais
      prisma.task.count({ where: { ...where, status: 'DONE' } }),
    ])

    return { pending, done, doneTotal }
  },

  async findById(
    organizationId: string,
    taskId: string,
  ): Promise<TaskWithRelations | null> {
    return prisma.task.findFirst({
      where:  { id: taskId, organizationId },
      select: taskWithRelationsSelect,
    })
  },

  async create(
    organizationId: string,
    createdById:    string,
    input:          CreateTaskInput,
  ): Promise<TaskWithRelations> {
    // Valida vínculo de contato se fornecido
    if (input.contactId) {
      const contact = await prisma.contact.findFirst({
        where:  { id: input.contactId, organizationId },
        select: { id: true },
      })
      if (!contact) throw new Error(`Contact ${input.contactId} not found`)
    }

    // Valida vínculo de deal se fornecido
    if (input.dealId) {
      const deal = await prisma.deal.findFirst({
        where:  { id: input.dealId, organizationId },
        select: { id: true },
      })
      if (!deal) throw new Error(`Deal ${input.dealId} not found`)
    }

    // Valida responsável se fornecido
    if (input.assignedToId) {
      const user = await prisma.user.findFirst({
        where:  { id: input.assignedToId, organizationId },
        select: { id: true },
      })
      if (!user) throw new Error(`User ${input.assignedToId} not found`)
    }

    const task = await prisma.task.create({
      data: {
        organizationId,
        createdById,
        title:        input.title,
        description:  input.description  ?? null,
        priority:     input.priority     ?? 'MEDIUM',
        dueAt:        input.dueAt        ?? null,
        assignedToId: input.assignedToId ?? null,
        contactId:    input.contactId    ?? null,
        dealId:       input.dealId       ?? null,
        status:       'PENDING',
      },
      select: taskWithRelationsSelect,
    })

    await eventBus.emit('task.created', {
      organizationId,
      taskId:            task.id,
      assignedToUserId:  task.assignedToId,
    })

    return task
  },

  // Marca a tarefa como concluída. Idempotente — se já estiver DONE, retorna sem alterar.
  async complete(
    organizationId: string,
    taskId:         string,
    completedById:  string,
  ): Promise<TaskWithRelations> {
    await assertTaskOwnership(organizationId, taskId)

    const task = await prisma.task.findFirst({
      where:  { id: taskId },
      select: { status: true },
    })

    if (task?.status === 'DONE') {
      return (await taskService.findById(organizationId, taskId))!
    }

    const updated = await prisma.task.update({
      where:  { id: taskId },
      data:   { status: 'DONE', completedAt: new Date() },
      select: taskWithRelationsSelect,
    })

    await eventBus.emit('task.completed', {
      organizationId,
      taskId,
      completedByUserId: completedById,
    })

    return updated
  },

  // Reabre uma tarefa concluída. Útil quando marcado por engano.
  async reopen(
    organizationId: string,
    taskId:         string,
  ): Promise<TaskWithRelations> {
    await assertTaskOwnership(organizationId, taskId)

    return prisma.task.update({
      where:  { id: taskId },
      data:   { status: 'PENDING', completedAt: null },
      select: taskWithRelationsSelect,
    })
  },

  async delete(organizationId: string, taskId: string): Promise<void> {
    await assertTaskOwnership(organizationId, taskId)
    await prisma.task.delete({ where: { id: taskId } })
  },
}
