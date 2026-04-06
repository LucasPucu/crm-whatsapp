import { auth } from '@/lib/auth'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft, Phone, ExternalLink } from 'lucide-react'
import { dealService } from '@/services/deal.service'
import { DealDetailCard } from '@/components/pipeline/deal-detail-card'
import { DealActions } from '@/components/pipeline/deal-actions'
import { DealTasks } from '@/components/pipeline/deal-tasks'

type Props = {
  params: Promise<{ id: string }>
}

export default async function DealDetailPage({ params }: Props) {
  const session = await auth()
  if (!session) redirect('/login')

  const { id } = await params
  const orgId  = session.user.organizationId

  const deal = await dealService.findById(orgId, id)
  if (!deal) notFound()

  // Estágios do pipeline buscados após confirmar que o deal existe.
  // Necessários para o seletor "Mover para estágio" no DealActions.
  const stages = await dealService.getPipelineStages(orgId, deal.pipelineId)

  return (
    <div className="px-6 py-6 max-w-4xl mx-auto">
      {/* Breadcrumb */}
      <Link
        href="/pipeline"
        className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-neutral-700 transition-colors mb-6"
      >
        <ChevronLeft size={13} strokeWidth={2} />
        Pipeline
      </Link>

      {/* Linha superior: deal + contato */}
      <div className="grid grid-cols-1 md:grid-cols-[1.2fr_1fr] gap-5 mb-5">
        {/* Coluna esquerda: dados do deal */}
        <DealDetailCard deal={deal} />

        {/* Coluna direita: contato resumido + ações */}
        <div className="flex flex-col gap-5">
          {/* Contato resumido */}
          <div className="bg-white rounded-xl border border-neutral-200 px-5 py-5">
            <h3 className="text-sm font-semibold text-neutral-900 mb-4">Contato</h3>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-neutral-900 flex items-center justify-center shrink-0">
                <span className="text-sm font-medium text-white">
                  {deal.contact.name.slice(0, 2).toUpperCase()}
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-neutral-900 truncate">{deal.contact.name}</p>
                {deal.contact.company && (
                  <p className="text-xs text-neutral-400 truncate">{deal.contact.company}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 mb-4">
              <Phone size={12} className="text-neutral-400 shrink-0" />
              <span className="text-xs text-neutral-500">{deal.contact.phoneNumber}</span>
            </div>

            <Link
              href={`/contacts/${deal.contact.id}`}
              className="inline-flex items-center gap-1.5 text-xs text-neutral-500 hover:text-neutral-900
                         border border-neutral-200 hover:border-neutral-300 rounded-lg px-3 py-1.5 transition-colors"
            >
              <ExternalLink size={12} />
              Ver ficha completa
            </Link>
          </div>

          {/* Ações do deal */}
          <DealActions
            dealId={id}
            currentStatus={deal.status}
            currentStageId={deal.stageId}
            stages={stages}
          />
        </div>
      </div>

      {/* Linha inferior: tarefas em largura total */}
      <DealTasks organizationId={orgId} dealId={id} />
    </div>
  )
}
