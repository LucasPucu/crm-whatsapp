import { Phone, Mail, Building2, Calendar } from 'lucide-react'
import type { Contact } from '@prisma/client'

type Props = {
  contact: Contact
}

function Field({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType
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
        <p className="text-sm text-neutral-900 mt-0.5 break-all">{value}</p>
      </div>
    </div>
  )
}

export function ContactDetailCard({ contact }: Props) {
  const initials = contact.name.slice(0, 2).toUpperCase()
  const createdAt = new Date(contact.createdAt).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
      {/* Avatar + nome */}
      <div className="px-5 py-5 border-b border-neutral-100">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-neutral-900 flex items-center justify-center shrink-0">
            <span className="text-sm font-medium text-white">{initials}</span>
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-neutral-900 truncate">{contact.name}</h2>
            {contact.company && (
              <p className="text-xs text-neutral-400 mt-0.5 truncate">{contact.company}</p>
            )}
          </div>
        </div>
      </div>

      {/* Campos */}
      <div className="px-5 py-5 flex flex-col gap-4">
        <Field icon={Phone} label="Telefone" value={contact.phoneNumber} />
        {contact.email && (
          <Field icon={Mail} label="E-mail" value={contact.email} />
        )}
        {contact.company && (
          <Field icon={Building2} label="Empresa" value={contact.company} />
        )}
        <Field icon={Calendar} label="Criado em" value={createdAt} />
      </div>
    </div>
  )
}
