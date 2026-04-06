import { z } from 'zod'
import { handler } from '@/lib/api'
import { requireAuth } from '@/lib/session'
import { taskService } from '@/services/task.service'

const patchTaskSchema = z.object({
  action: z.enum(['complete', 'reopen', 'delete']),
})

type RouteContext = { params: Promise<{ id: string }> }

// PATCH /api/tasks/[id] — ações sobre uma tarefa existente
export const PATCH = handler(async (request, context) => {
  const session  = await requireAuth()
  const { id }   = await (context as RouteContext).params
  const { action } = patchTaskSchema.parse(await request.json())

  if (action === 'complete') {
    const task = await taskService.complete(session.organizationId, id, session.id)
    return Response.json(task)
  }

  if (action === 'reopen') {
    const task = await taskService.reopen(session.organizationId, id)
    return Response.json(task)
  }

  // action === 'delete'
  await taskService.delete(session.organizationId, id)
  return new Response(null, { status: 204 })
})
