'use client'

import { useState, useTransition, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Trophy, XCircle, ChevronRight } from 'lucide-react'
import { clsx } from 'clsx'

type Stage = {
  id:    string
  name:  string
  order: number
  color: string
}

type Props = {
  dealId:         string
  currentStatus:  'OPEN' | 'WON' | 'LOST'
  currentStageId: string
  stages:         Stage[]
}

// Padrão de confirmação em dois cliques para ações irreversíveis.
// Primeiro clique: muda para estado "confirmar".
// Segundo clique: executa a ação.
// Clique fora (blur/escape): cancela.
type ConfirmState = 'won' | 'lost' | null

export function DealActions({ dealId, currentStatus, currentStageId, stages }: Props) {
  const router                       = useRouter()
  const [isPending, startTransition] = useTransition()
  const [confirm, setConfirm]        = useState<ConfirmState>(null)
  const [stageOpen, setStageOpen]    = useState(false)
  const [error, setError]            = useState<string | null>(null)
  const stageDropdownRef             = useRef<HTMLDivElement>(null)

  const isClosed   = currentStatus !== 'OPEN'
  const otherStages = stages.filter((s) => s.id !== currentStageId)

  useEffect(() => {
    if (!stageOpen) return
    function handleClickOutside(e: MouseEvent) {
      if (stageDropdownRef.current && !stageDropdownRef.current.contains(e.target as Node)) {
        setStageOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [stageOpen])

  async function handleStatus(action: 'won' | 'lost') {
    setConfirm(null)
    setError(null)

    const res = await fetch(`/api/deals/${dealId}/status`, {
      method:  'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ action }),
    })

    if (!res.ok) {
      setError('Falha ao atualizar status. Tente novamente.')
      return
    }

    startTransition(() => { router.refresh() })
  }

  async function handleMoveStage(targetStageId: string) {
    setStageOpen(false)
    setError(null)

    const res = await fetch(`/api/deals/${dealId}/stage`, {
      method:  'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ stageId: targetStageId }),
    })

    if (!res.ok) {
      setError('Falha ao mover estágio. Tente novamente.')
      return
    }

    startTransition(() => { router.refresh() })
  }

  // Deal fechado: mostra apenas o estado atual, sem ações destrutivas adicionais
  if (isClosed) {
    return (
      <div className="bg-white rounded-xl border border-neutral-200 px-5 py-4">
        <p className="text-xs text-neutral-400 text-center">
          {currentStatus === 'WON'
            ? 'Este negócio foi marcado como ganho.'
            : 'Este negócio foi marcado como perdido.'}
        </p>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-xl border border-neutral-200 px-5 py-4 flex flex-col gap-3">
      <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide">Ações</p>

      <div className="flex flex-col gap-2">
        {/* Marcar como Ganho */}
        {confirm === 'won' ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-neutral-600 flex-1">Confirmar como ganho?</span>
            <button
              onClick={() => void handleStatus('won')}
              disabled={isPending}
              className="text-xs font-medium px-3 py-1.5 rounded-lg bg-neutral-900 text-white hover:bg-neutral-800 disabled:opacity-50 transition-colors"
            >
              Confirmar
            </button>
            <button
              onClick={() => setConfirm(null)}
              className="text-xs text-neutral-400 hover:text-neutral-700 px-2 py-1.5 transition-colors"
            >
              Cancelar
            </button>
          </div>
        ) : (
          <button
            onClick={() => { setConfirm('won'); setStageOpen(false) }}
            disabled={isPending}
            className={clsx(
              'flex items-center gap-2 w-full px-3 py-2.5 rounded-lg border text-sm font-medium transition-colors text-left',
              'border-neutral-200 text-neutral-700 hover:bg-neutral-50 hover:border-neutral-300',
              'disabled:opacity-50',
            )}
          >
            <Trophy size={14} className="text-neutral-500 shrink-0" />
            Marcar como ganho
          </button>
        )}

        {/* Marcar como Perdido */}
        {confirm === 'lost' ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-neutral-600 flex-1">Confirmar como perdido?</span>
            <button
              onClick={() => void handleStatus('lost')}
              disabled={isPending}
              className="text-xs font-medium px-3 py-1.5 rounded-lg bg-neutral-900 text-white hover:bg-neutral-800 disabled:opacity-50 transition-colors"
            >
              Confirmar
            </button>
            <button
              onClick={() => setConfirm(null)}
              className="text-xs text-neutral-400 hover:text-neutral-700 px-2 py-1.5 transition-colors"
            >
              Cancelar
            </button>
          </div>
        ) : (
          <button
            onClick={() => { setConfirm('lost'); setStageOpen(false) }}
            disabled={isPending}
            className={clsx(
              'flex items-center gap-2 w-full px-3 py-2.5 rounded-lg border text-sm font-medium transition-colors text-left',
              'border-neutral-200 text-neutral-700 hover:bg-neutral-50 hover:border-neutral-300',
              'disabled:opacity-50',
            )}
          >
            <XCircle size={14} className="text-neutral-500 shrink-0" />
            Marcar como perdido
          </button>
        )}

        {/* Mover estágio — só exibe se houver outros estágios */}
        {otherStages.length > 0 && confirm === null && (
          <div ref={stageDropdownRef} className="relative">
            <button
              onClick={() => setStageOpen((v) => !v)}
              disabled={isPending}
              className={clsx(
                'flex items-center gap-2 w-full px-3 py-2.5 rounded-lg border text-sm font-medium transition-colors text-left',
                'border-neutral-200 text-neutral-700 hover:bg-neutral-50 hover:border-neutral-300',
                'disabled:opacity-50',
              )}
            >
              <ChevronRight size={14} className="text-neutral-500 shrink-0" />
              Mover para estágio…
            </button>

            {stageOpen && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-xl border border-neutral-200 shadow-lg z-10 py-1 overflow-hidden">
                {otherStages.map((stage) => (
                  <button
                    key={stage.id}
                    onClick={() => void handleMoveStage(stage.id)}
                    className="w-full text-left px-3 py-2.5 text-sm text-neutral-700 hover:bg-neutral-50 transition-colors flex items-center gap-2.5"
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

      {error && (
        <p className="text-xs text-red-500">{error}</p>
      )}
    </div>
  )
}
