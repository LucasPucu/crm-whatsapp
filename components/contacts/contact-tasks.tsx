import { taskService } from '@/services/task.service'
import { TaskList } from '@/components/tasks/task-list'
import { TaskForm } from '@/components/tasks/task-form'

type Props = {
  organizationId: string
  contactId:      string
}

// Server Component — busca as tarefas do contato no servidor.
// O TaskForm é Client Component embutido para criação contextual.
export async function ContactTasks({ organizationId, contactId }: Props) {
  const result = await taskService.list(organizationId, { contactId })

  const pendingCount = result.pending.length
  const totalCount   = result.pending.length + result.doneTotal

  return (
    <div className="bg-white rounded-xl border border-neutral-200 px-5 py-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-neutral-900">Tarefas</h3>
        <span className="text-xs text-neutral-400">
          {totalCount === 0
            ? 'Nenhuma'
            : pendingCount > 0
              ? `${pendingCount} pendente${pendingCount !== 1 ? 's' : ''}`
              : 'Todas concluídas'
          }
        </span>
      </div>

      <div className="mb-3">
        <TaskForm
          contactId={contactId}
          label="Nova tarefa para este contato"
        />
      </div>

      <TaskList result={result} compact />
    </div>
  )
}
