import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { taskService } from '@/services/task.service'
import { TaskList } from '@/components/tasks/task-list'
import { TaskForm } from '@/components/tasks/task-form'

export default async function TasksPage() {
  const session = await auth()
  if (!session) redirect('/login')

  const result = await taskService.list(session.user.organizationId)

  const pendingCount = result.pending.length
  const overdueCount = result.pending.filter((t) => {
    if (!t.dueAt) return false
    const due   = new Date(t.dueAt)
    const today = new Date()
    return due < new Date(today.getFullYear(), today.getMonth(), today.getDate())
  }).length

  return (
    <div className="px-6 py-6 max-w-2xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-baseline justify-between">
          <h1 className="text-base font-semibold text-neutral-900">Tarefas</h1>
          <div className="flex items-center gap-3 text-xs text-neutral-400">
            {pendingCount > 0 && (
              <span>{pendingCount} pendente{pendingCount !== 1 ? 's' : ''}</span>
            )}
            {overdueCount > 0 && (
              <span className="text-red-500 font-medium">
                {overdueCount} vencida{overdueCount !== 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Formulário de criação */}
      <div className="mb-5">
        <TaskForm />
      </div>

      {/* Lista */}
      <TaskList result={result} />
    </div>
  )
}
