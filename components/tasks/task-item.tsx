'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Link2, Calendar, AlertCircle } from 'lucide-react'
import { clsx } from 'clsx'
import type { TaskWithRelations } from '@/services/task.service'

type Props = {
  task:        TaskWithRelations
  // hideContext: omite os badges de vínculo (contato/deal) quando já estamos
  // dentro do contexto daquele contato/deal
  hideContext?: boolean
}

const PRIORITY_STYLE = {
  HIGH:   'text-red-600 bg-red-50 border-red-200',
  MEDIUM: 'text-amber-600 bg-amber-50 border-amber-200',
  LOW:    'text-neutral-500 bg-neutral-100 border-neutral-200',
} as const

const PRIORITY_LABEL = {
  HIGH:   'Alta',
  MEDIUM: 'Média',
  LOW:    'Baixa',
} as const

function formatDueDate(date: Date | string): { label: string; overdue: boolean } {
  const d   = typeof date === 'string' ? new Date(date) : date
  const now = new Date()
  // Comparar apenas datas, sem hora
  const dDay   = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const today  = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diff   = Math.round((dDay.getTime() - today.getTime()) / 86_400_000)

  if (diff < 0)  return { label: `Venceu há ${Math.abs(diff)}d`, overdue: true }
  if (diff === 0) return { label: 'Vence hoje', overdue: false }
  if (diff === 1) return { label: 'Vence amanhã', overdue: false }
  return {
    label:   d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
    overdue: false,
  }
}

export function TaskItem({ task, hideContext = false }: Props) {
  const router                       = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError]            = useState<string | null>(null)
  const isDone                       = task.status === 'DONE'

  async function handleToggle() {
    setError(null)
    const action = isDone ? 'reopen' : 'complete'

    const res = await fetch(`/api/tasks/${task.id}`, {
      method:  'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ action }),
    })

    if (!res.ok) {
      setError('Falha. Tente novamente.')
      return
    }

    startTransition(() => { router.refresh() })
  }

  const dueInfo = task.dueAt ? formatDueDate(task.dueAt) : null

  return (
    <div
      className={clsx(
        'flex items-start gap-3 py-3 px-4 rounded-xl border transition-colors',
        isDone
          ? 'bg-neutral-50 border-neutral-100'
          : 'bg-white border-neutral-200 hover:border-neutral-300',
        isPending && 'opacity-60',
      )}
    >
      {/* Checkbox */}
      <button
        onClick={() => void handleToggle()}
        disabled={isPending}
        title={isDone ? 'Reabrir tarefa' : 'Marcar como concluída'}
        className={clsx(
          'mt-0.5 w-4 h-4 rounded border-2 shrink-0 flex items-center justify-center',
          'transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-neutral-900',
          isDone
            ? 'bg-neutral-900 border-neutral-900'
            : 'border-neutral-300 hover:border-neutral-500',
        )}
      >
        {isDone && (
          <svg width="8" height="6" viewBox="0 0 8 6" fill="none">
            <path d="M1 3L3 5L7 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        )}
      </button>

      {/* Conteúdo */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <p
            className={clsx(
              'text-sm leading-snug',
              isDone ? 'line-through text-neutral-400' : 'text-neutral-900 font-medium',
            )}
          >
            {task.title}
          </p>

          {/* Badge de prioridade — só para pendentes */}
          {!isDone && (
            <span
              className={clsx(
                'shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded border',
                PRIORITY_STYLE[task.priority],
              )}
            >
              {PRIORITY_LABEL[task.priority]}
            </span>
          )}
        </div>

        {task.description && !isDone && (
          <p className="text-xs text-neutral-500 mt-0.5 truncate">{task.description}</p>
        )}

        {/* Meta: data, contexto */}
        <div className="flex items-center gap-3 mt-1.5 flex-wrap">
          {dueInfo && !isDone && (
            <div className={clsx(
              'flex items-center gap-1',
              dueInfo.overdue ? 'text-red-500' : 'text-neutral-400',
            )}>
              {dueInfo.overdue
                ? <AlertCircle size={11} />
                : <Calendar size={11} />
              }
              <span className="text-[11px]">{dueInfo.label}</span>
            </div>
          )}

          {!hideContext && task.contact && (
            <div className="flex items-center gap-1 text-neutral-400">
              <Link2 size={11} />
              <span className="text-[11px] truncate max-w-[120px]">{task.contact.name}</span>
            </div>
          )}

          {!hideContext && task.deal && (
            <div className="flex items-center gap-1 text-neutral-400">
              <Link2 size={11} />
              <span className="text-[11px] truncate max-w-[120px]">{task.deal.title}</span>
            </div>
          )}

          {task.assignedTo && !isDone && (
            <span className="text-[11px] text-neutral-400">
              → {task.assignedTo.name}
            </span>
          )}
        </div>

        {error && <p className="text-[11px] text-red-500 mt-1">{error}</p>}
      </div>
    </div>
  )
}
