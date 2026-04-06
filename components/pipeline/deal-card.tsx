'use client'

import { useState, useTransition, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ChevronRight, Building2, DollarSign, CheckSquare } from 'lucide-react'
import { clsx } from 'clsx'
import type { DealForClient, PipelineWithStagesAndDeals } from '@/services/deal.service'

type Props = {
  deal:   DealForClient
  stages: PipelineWithStagesAndDeals['stages']
}

function formatCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat('pt-BR', {
    style:    'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(value)
}

export function DealCard({ deal, stages }: Props) {
  const router                    = useRouter()
  const [isPending, startTransition] = useTransition()
  const [open, setOpen]           = useState(false)
  const [error, setError]         = useState<string | null>(null)
  const dropdownRef               = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  const otherStages = stages.filter((s) => s.id !== deal.stageId)

  async function handleMove(targetStageId: string) {
    setOpen(false)
    setError(null)

    const res = await fetch(`/api/deals/${deal.id}/stage`, {
      method:  'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ stageId: targetStageId }),
    })

    if (!res.ok) {
      setError('Falha ao mover. Tente novamente.')
      return
    }

    startTransition(() => {
      router.refresh()
    })
  }

  return (
    <div
      className={clsx(
        'bg-white rounded-xl border border-neutral-200 p-3.5 shadow-sm',
        'hover:border-neutral-300 transition-colors',
        isPending && 'opacity-60',
      )}
    >
      {/* Título — link para a ficha do deal */}
      <Link
        href={`/pipeline/${deal.id}`}
        className="block text-sm font-medium text-neutral-900 leading-snug mb-2 hover:text-neutral-600 transition-colors"
      >
        {deal.title}
      </Link>

      {/* Contato */}
      <div className="flex items-center gap-1.5 mb-1.5">
        <div className="w-5 h-5 rounded-full bg-neutral-100 flex items-center justify-center shrink-0">
          <span className="text-[9px] font-medium text-neutral-500">
            {deal.contact.name.slice(0, 2).toUpperCase()}
          </span>
        </div>
        <span className="text-xs text-neutral-500 truncate">{deal.contact.name}</span>
      </div>

      {/* Empresa + valor */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 min-w-0">
          {deal.contact.company && (
            <>
              <Building2 size={11} className="text-neutral-300 shrink-0" />
              <span className="text-xs text-neutral-400 truncate">{deal.contact.company}</span>
            </>
          )}
        </div>
        {deal.value !== null && (
          <div className="flex items-center gap-0.5 shrink-0">
            <DollarSign size={11} className="text-neutral-400" />
            <span className="text-xs font-medium text-neutral-700">
              {formatCurrency(deal.value, deal.currency)}
            </span>
          </div>
        )}
      </div>

      {/* Badge de tarefas pendentes */}
      {deal._count.tasks > 0 && (
        <div className="flex items-center gap-1 mt-2">
          <CheckSquare size={11} className="text-neutral-400" />
          <span className="text-[11px] text-neutral-400">
            {deal._count.tasks} tarefa{deal._count.tasks !== 1 ? 's' : ''} pendente{deal._count.tasks !== 1 ? 's' : ''}
          </span>
        </div>
      )}

      {/* Erro inline */}
      {error && (
        <p className="text-[11px] text-red-500 mt-2">{error}</p>
      )}

      {/* Ações */}
      {otherStages.length > 0 && (
        <div ref={dropdownRef} className="relative mt-3 pt-3 border-t border-neutral-100">
          <button
            onClick={() => setOpen((v) => !v)}
            disabled={isPending}
            className="flex items-center gap-1 text-[11px] text-neutral-400 hover:text-neutral-700 transition-colors disabled:opacity-50"
          >
            <ChevronRight size={12} />
            Mover para…
          </button>

          {open && (
            <div className="absolute bottom-full left-0 mb-1 w-44 bg-white rounded-xl border border-neutral-200 shadow-lg z-10 py-1 overflow-hidden">
              {otherStages.map((stage) => (
                <button
                  key={stage.id}
                  onClick={() => void handleMove(stage.id)}
                  className="w-full text-left px-3 py-2 text-xs text-neutral-700 hover:bg-neutral-50 transition-colors flex items-center gap-2"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: stage.color }}
                  />
                  {stage.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
