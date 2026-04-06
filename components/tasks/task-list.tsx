import { TaskItem } from './task-item'
import type { TaskListResult } from '@/services/task.service'

type Props = {
  result:   TaskListResult
  // compact: usado em contextos embutidos (ficha de contato, deal).
  // Remove seções com cabeçalhos formais, diminui estado vazio, oculta concluídas.
  compact?: boolean
}

export function TaskList({ result, compact = false }: Props) {
  const { pending, done, doneTotal } = result

  if (compact) {
    return (
      <div className="flex flex-col gap-2">
        {pending.length === 0 ? (
          <p className="text-xs text-neutral-400 py-3 text-center">
            Nenhuma tarefa pendente
          </p>
        ) : (
          pending.map((task) => (
            <TaskItem key={task.id} task={task} hideContext />
          ))
        )}

        {/* Concluídas em modo compacto: mostrar apenas 3 mais recentes, sem seção */}
        {done.length > 0 && (
          <>
            <div className="border-t border-neutral-100 pt-2 mt-1">
              {done.slice(0, 3).map((task) => (
                <TaskItem key={task.id} task={task} hideContext />
              ))}
            </div>
            {doneTotal > 3 && (
              <p className="text-[11px] text-neutral-400 text-center">
                +{doneTotal - 3} concluída{doneTotal - 3 !== 1 ? 's' : ''}
              </p>
            )}
          </>
        )}
      </div>
    )
  }

  // Modo completo — página /tasks
  return (
    <div className="flex flex-col gap-6">
      {/* Pendentes */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold text-neutral-500 uppercase tracking-wide">
            Pendentes
          </h2>
          <span className="text-xs text-neutral-400">{pending.length}</span>
        </div>

        {pending.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center border border-dashed border-neutral-200 rounded-xl">
            <p className="text-sm font-medium text-neutral-600">Nenhuma tarefa pendente</p>
            <p className="text-xs text-neutral-400 mt-1">
              Crie uma tarefa acima para começar
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {pending.map((task) => (
              <TaskItem key={task.id} task={task} />
            ))}
          </div>
        )}
      </section>

      {/* Concluídas — visível somente se houver alguma */}
      {done.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-semibold text-neutral-400 uppercase tracking-wide">
              Concluídas
            </h2>
            <span className="text-xs text-neutral-400">
              {doneTotal > 10 ? `${done.length} de ${doneTotal}` : done.length}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {done.map((task) => (
              <TaskItem key={task.id} task={task} />
            ))}
          </div>

          {doneTotal > 10 && (
            <p className="text-xs text-neutral-400 text-center mt-3">
              Mostrando as 10 mais recentes de {doneTotal} concluídas
            </p>
          )}
        </section>
      )}
    </div>
  )
}
