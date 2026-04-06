import { DealCard } from './deal-card'
import type { PipelineWithStagesAndDeals } from '@/services/deal.service'

type Stage  = PipelineWithStagesAndDeals['stages'][number]
type Stages = PipelineWithStagesAndDeals['stages']

type Props = {
  stage:  Stage
  stages: Stages   // todas as colunas — necessário para o menu "mover para"
}

export function KanbanColumn({ stage, stages }: Props) {
  const totalValue = stage.deals
    .filter((d) => d.value !== null)
    .reduce((sum, d) => sum + (d.value ?? 0), 0)

  const hasValue = stage.deals.some((d) => d.value !== null)

  return (
    <div className="flex flex-col w-64 shrink-0">
      {/* Header da coluna */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: stage.color }}
          />
          <span className="text-xs font-semibold text-neutral-700 uppercase tracking-wide">
            {stage.name}
          </span>
          <span className="text-xs text-neutral-400 font-normal">
            {stage.deals.length}
          </span>
        </div>
        {hasValue && (
          <span className="text-[11px] text-neutral-400">
            {new Intl.NumberFormat('pt-BR', {
              style:    'currency',
              currency: 'BRL',
              maximumFractionDigits: 0,
            }).format(totalValue)}
          </span>
        )}
      </div>

      {/* Cards */}
      <div className="flex flex-col gap-2.5">
        {stage.deals.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-200 py-6 flex items-center justify-center">
            <p className="text-xs text-neutral-300">Sem deals</p>
          </div>
        ) : (
          stage.deals.map((deal) => (
            <DealCard key={deal.id} deal={deal} stages={stages} />
          ))
        )}
      </div>
    </div>
  )
}
