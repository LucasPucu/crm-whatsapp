import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { GitMerge } from 'lucide-react'
import { dealService } from '@/services/deal.service'
import { KanbanBoard } from '@/components/pipeline/kanban-board'

export default async function PipelinePage() {
  const session = await auth()
  if (!session) redirect('/login')

  const pipeline = await dealService.getDefaultPipelineWithDeals(session.user.organizationId)

  // Pipeline padrão não existe — orientar o admin a criar via seed/settings
  if (!pipeline) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center px-6">
        <div className="w-12 h-12 rounded-xl bg-neutral-100 flex items-center justify-center mb-4">
          <GitMerge size={20} className="text-neutral-400" strokeWidth={1.5} />
        </div>
        <p className="text-sm font-medium text-neutral-700">Nenhum pipeline configurado</p>
        <p className="text-xs text-neutral-400 mt-1 max-w-xs">
          Execute o seed do banco de dados para criar o pipeline padrão da organização.
        </p>
        <code className="mt-3 text-[11px] bg-neutral-100 text-neutral-500 px-3 py-1.5 rounded-lg font-mono">
          npm run db:seed
        </code>
      </div>
    )
  }

  const totalDeals = pipeline.stages.reduce((sum, s) => sum + s.deals.length, 0)
  const totalValue = pipeline.stages
    .flatMap((s) => s.deals)
    .filter((d) => d.value !== null)
    .reduce((sum, d) => sum + (d.value ?? 0), 0)

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-neutral-200 bg-white shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-base font-semibold text-neutral-900">{pipeline.name}</h1>
            <p className="text-xs text-neutral-400 mt-0.5">
              {totalDeals === 0
                ? 'Nenhum deal aberto'
                : `${totalDeals} deal${totalDeals !== 1 ? 's' : ''} aberto${totalDeals !== 1 ? 's' : ''}`}
              {totalValue > 0 && (
                <span className="ml-2">
                  ·{' '}
                  {new Intl.NumberFormat('pt-BR', {
                    style: 'currency',
                    currency: 'BRL',
                    maximumFractionDigits: 0,
                  }).format(totalValue)}{' '}
                  em aberto
                </span>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Kanban — scroll horizontal */}
      <div className="flex-1 overflow-hidden">
        <div className="h-full overflow-y-auto">
          <div className="py-5">
            <KanbanBoard pipeline={pipeline} />
          </div>
        </div>
      </div>
    </div>
  )
}
