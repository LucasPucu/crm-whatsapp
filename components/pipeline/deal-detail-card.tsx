import Link from 'next/link'
import { DollarSign, Calendar, GitMerge, User } from 'lucide-react'
import type { DealForClient } from '@/services/deal.service'

type Props = {
  deal: DealForClient
}

const STATUS_LABEL: Record<string, string> = {
  OPEN: 'Em aberto',
  WON:  'Ganho',
  LOST: 'Perdido',
}

const STATUS_STYLE: Record<string, string> = {
  OPEN: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  WON:  'bg-blue-50 text-blue-700 border-blue-200',
  LOST: 'bg-neutral-100 text-neutral-500 border-neutral-200',
}

function Field({
  icon: Icon,
  label,
  value,
}: {
  icon:  React.ElementType
  label: string
  value: string
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-7 h-7 rounded-lg bg-neutral-100 flex items-center justify-center shrink-0 mt-0.5">
        <Icon size={13} className="text-neutral-500" strokeWidth={1.75} />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] text-neutral-400 uppercase tracking-wide font-medium">{label}</p>
        <p className="text-sm text-neutral-900 mt-0.5">{value}</p>
      </div>
    </div>
  )
}

function formatCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat('pt-BR', {
    style:                 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value)
}

function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString('pt-BR', {
    day:   '2-digit',
    month: 'long',
    year:  'numeric',
  })
}

export function DealDetailCard({ deal }: Props) {
  return (
    <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
      {/* Header: título + status */}
      <div className="px-5 py-5 border-b border-neutral-100">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-base font-semibold text-neutral-900 leading-snug">{deal.title}</h2>
          <span
            className={[
              'shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full border mt-0.5',
              STATUS_STYLE[deal.status] ?? STATUS_STYLE.OPEN,
            ].join(' ')}
          >
            {STATUS_LABEL[deal.status] ?? deal.status}
          </span>
        </div>

        {/* Estágio */}
        <div className="flex items-center gap-2 mt-2">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: deal.stage.color }}
          />
          <span className="text-xs text-neutral-500">{deal.stage.name}</span>
        </div>
      </div>

      {/* Campos */}
      <div className="px-5 py-5 flex flex-col gap-4">
        {deal.value !== null && (
          <Field
            icon={DollarSign}
            label="Valor"
            value={formatCurrency(deal.value, deal.currency)}
          />
        )}

        <Field
          icon={GitMerge}
          label="Estágio"
          value={deal.stage.name}
        />

        {deal.expectedCloseAt && (
          <Field
            icon={Calendar}
            label="Previsão de fechamento"
            value={formatDate(deal.expectedCloseAt)}
          />
        )}

        {deal.closedAt && deal.status !== 'OPEN' && (
          <Field
            icon={Calendar}
            label={deal.status === 'WON' ? 'Fechado em' : 'Perdido em'}
            value={formatDate(deal.closedAt)}
          />
        )}

        {/* Contato vinculado — link para a ficha */}
        <div className="flex items-start gap-3">
          <div className="w-7 h-7 rounded-lg bg-neutral-100 flex items-center justify-center shrink-0 mt-0.5">
            <User size={13} className="text-neutral-500" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-neutral-400 uppercase tracking-wide font-medium mb-0.5">
              Contato
            </p>
            <Link
              href={`/contacts/${deal.contact.id}`}
              className="text-sm text-neutral-900 hover:text-neutral-600 transition-colors font-medium"
            >
              {deal.contact.name}
            </Link>
            {deal.contact.company && (
              <p className="text-xs text-neutral-400 mt-0.5">{deal.contact.company}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
