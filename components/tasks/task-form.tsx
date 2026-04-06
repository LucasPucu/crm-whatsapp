'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { clsx } from 'clsx'

type Priority = 'LOW' | 'MEDIUM' | 'HIGH'

const PRIORITY_LABEL: Record<Priority, string> = {
  LOW:    'Baixa',
  MEDIUM: 'Média',
  HIGH:   'Alta',
}

type Props = {
  // Quando fornecidos, a tarefa é criada já vinculada ao contexto
  contactId?: string
  dealId?:    string
  // Texto do botão de ativação — personalizável por contexto
  label?:     string
}

export function TaskForm({ contactId, dealId, label = 'Nova tarefa' }: Props) {
  const router                       = useRouter()
  const [isPending, startTransition] = useTransition()
  const [open, setOpen]              = useState(false)
  const [error, setError]            = useState<string | null>(null)

  const [title,       setTitle]       = useState('')
  const [description, setDescription] = useState('')
  const [priority,    setPriority]    = useState<Priority>('MEDIUM')
  const [dueAt,       setDueAt]       = useState('')

  function reset() {
    setTitle('')
    setDescription('')
    setPriority('MEDIUM')
    setDueAt('')
    setError(null)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    setError(null)

    const res = await fetch('/api/tasks', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({
        title:       title.trim(),
        description: description.trim() || undefined,
        priority,
        dueAt:       dueAt ? new Date(dueAt).toISOString() : undefined,
        // Vínculos contextuais — presentes apenas quando o form é usado em contexto
        contactId:   contactId ?? undefined,
        dealId:      dealId    ?? undefined,
      }),
    })

    if (!res.ok) {
      setError('Falha ao criar tarefa. Tente novamente.')
      return
    }

    reset()
    setOpen(false)
    startTransition(() => { router.refresh() })
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 text-sm text-neutral-500 hover:text-neutral-900
                   border border-dashed border-neutral-300 hover:border-neutral-400
                   rounded-xl px-4 py-2.5 transition-colors w-full"
      >
        <Plus size={14} />
        {label}
      </button>
    )
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="bg-white rounded-xl border border-neutral-200 p-4 flex flex-col gap-3"
    >
      {/* Título */}
      <input
        autoFocus
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Título da tarefa…"
        maxLength={300}
        required
        className="w-full text-sm text-neutral-900 placeholder-neutral-400 border-0 outline-none
                   focus:ring-0 p-0 font-medium"
      />

      {/* Descrição */}
      <textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Descrição opcional…"
        rows={2}
        maxLength={2000}
        className="w-full text-sm text-neutral-600 placeholder-neutral-400 resize-none
                   border-0 outline-none focus:ring-0 p-0"
      />

      <div className="flex items-center gap-3 pt-1 border-t border-neutral-100 flex-wrap">
        {/* Prioridade */}
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value as Priority)}
          className="text-xs text-neutral-600 border border-neutral-200 rounded-lg px-2 py-1.5
                     focus:outline-none focus:ring-2 focus:ring-neutral-900 bg-white"
        >
          {(Object.keys(PRIORITY_LABEL) as Priority[]).map((p) => (
            <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>
          ))}
        </select>

        {/* Data de vencimento */}
        <input
          type="date"
          value={dueAt}
          onChange={(e) => setDueAt(e.target.value)}
          className="text-xs text-neutral-600 border border-neutral-200 rounded-lg px-2 py-1.5
                     focus:outline-none focus:ring-2 focus:ring-neutral-900 bg-white"
        />

        {/* Ações */}
        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={() => { reset(); setOpen(false) }}
            className="text-xs text-neutral-400 hover:text-neutral-700 transition-colors px-2 py-1.5"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isPending || !title.trim()}
            className={clsx(
              'text-xs font-medium px-3 py-1.5 rounded-lg transition-colors',
              isPending || !title.trim()
                ? 'bg-neutral-100 text-neutral-400 cursor-not-allowed'
                : 'bg-neutral-900 text-white hover:bg-neutral-800',
            )}
          >
            {isPending ? 'Criando…' : 'Criar tarefa'}
          </button>
        </div>
      </div>

      {error && <p className="text-xs text-red-500">{error}</p>}
    </form>
  )
}
