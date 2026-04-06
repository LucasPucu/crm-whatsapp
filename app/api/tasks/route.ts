import { z } from 'zod'
import { handler } from '@/lib/api'
import { requireAuth } from '@/lib/session'
import { taskService } from '@/services/task.service'

const createTaskSchema = z.object({
  title:        z.string().min(1).max(300).trim(),
  description:  z.string().max(2000).trim().optional(),
  priority:     z.enum(['LOW', 'MEDIUM', 'HIGH']).default('MEDIUM'),
  dueAt:        z.string().datetime().optional().transform((v) => v ? new Date(v) : undefined),
  assignedToId: z.string().cuid().optional(),
  contactId:    z.string().cuid().optional(),
  dealId:       z.string().cuid().optional(),
})

// GET /api/tasks — lista tarefas da organização (pendentes + concluídas recentes)
export const GET = handler(async (request) => {
  const session = await requireAuth()

  const { searchParams } = new URL(request.url)
  const contactId        = searchParams.get('contactId') ?? undefined
  const dealId           = searchParams.get('dealId')    ?? undefined

  const result = await taskService.list(session.organizationId, {
    contactId,
    dealId,
    // assignedToId pode ser adicionado como filtro futuramente
  })

  return Response.json(result)
})

// POST /api/tasks — cria uma nova tarefa
export const POST = handler(async (request) => {
  const session = await requireAuth()
  const body    = createTaskSchema.parse(await request.json())

  const task = await taskService.create(session.organizationId, session.id, {
    title:        body.title,
    description:  body.description,
    priority:     body.priority,
    dueAt:        body.dueAt,
    assignedToId: body.assignedToId,
    contactId:    body.contactId,
    dealId:       body.dealId,
  })

  return Response.json(task, { status: 201 })
})
