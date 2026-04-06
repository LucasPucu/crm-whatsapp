import Link from 'next/link'
import { Building2, Phone } from 'lucide-react'
import type { Contact } from '@prisma/client'

type Props = {
  contact: Contact
}

export function ContactCard({ contact }: Props) {
  const initials = contact.name.slice(0, 2).toUpperCase()

  return (
    <Link
      href={`/contacts/${contact.id}`}
      className="flex items-start gap-3 p-4 bg-white rounded-xl border border-neutral-200 hover:border-neutral-300 hover:shadow-sm transition-all"
    >
      {/* Avatar */}
      <div className="w-9 h-9 rounded-full bg-neutral-100 flex items-center justify-center shrink-0">
        <span className="text-xs font-medium text-neutral-600">{initials}</span>
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-neutral-900 truncate">{contact.name}</p>

        <div className="flex items-center gap-1 mt-1">
          <Phone size={11} className="text-neutral-400 shrink-0" />
          <span className="text-xs text-neutral-500 truncate">{contact.phoneNumber}</span>
        </div>

        {contact.company && (
          <div className="flex items-center gap-1 mt-0.5">
            <Building2 size={11} className="text-neutral-400 shrink-0" />
            <span className="text-xs text-neutral-400 truncate">{contact.company}</span>
          </div>
        )}
      </div>
    </Link>
  )
}
