import { ContactCard } from './contact-card'
import type { Contact } from '@prisma/client'

type Props = {
  contacts: Contact[]
  search?: string
}

export function ContactList({ contacts, search }: Props) {
  if (contacts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center mb-3">
          <span className="text-neutral-400 text-lg">👤</span>
        </div>
        {search ? (
          <>
            <p className="text-sm font-medium text-neutral-600">Nenhum resultado</p>
            <p className="text-xs text-neutral-400 mt-1">
              Nenhum contato encontrado para &ldquo;{search}&rdquo;
            </p>
          </>
        ) : (
          <>
            <p className="text-sm font-medium text-neutral-600">Nenhum contato ainda</p>
            <p className="text-xs text-neutral-400 mt-1">
              Contatos criados via WhatsApp aparecerão aqui
            </p>
          </>
        )}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {contacts.map((contact) => (
        <ContactCard key={contact.id} contact={contact} />
      ))}
    </div>
  )
}
