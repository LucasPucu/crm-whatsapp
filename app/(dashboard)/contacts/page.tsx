import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { contactService } from '@/services/contact.service'
import { ContactList } from '@/components/contacts/contact-list'
import { ContactSearch } from '@/components/contacts/contact-search'

type Props = {
  searchParams: Promise<{ search?: string; page?: string }>
}

export default async function ContactsPage({ searchParams }: Props) {
  const session = await auth()
  if (!session) redirect('/login')

  const { search, page: pageParam } = await searchParams
  const page = pageParam ? Math.max(1, parseInt(pageParam, 10)) : 1

  const { items: contacts, total, pageSize } = await contactService.list(
    session.user.organizationId,
    { search, page, pageSize: 48 },
  )

  const totalPages = Math.ceil(total / pageSize)

  return (
    <div className="px-6 py-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-base font-semibold text-neutral-900">Contatos</h1>
          <p className="text-xs text-neutral-400 mt-0.5">
            {total === 0 ? 'Nenhum contato' : `${total} contato${total !== 1 ? 's' : ''}`}
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="mb-5">
        <ContactSearch defaultValue={search ?? ''} />
      </div>

      {/* List */}
      <ContactList contacts={contacts} search={search} />

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-6 pt-4 border-t border-neutral-200">
          <span className="text-xs text-neutral-400">
            Página {page} de {totalPages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <a
                href={`/contacts?${new URLSearchParams({ ...(search ? { search } : {}), page: String(page - 1) })}`}
                className="px-3 py-1.5 text-xs rounded-lg border border-neutral-200 hover:bg-neutral-50 transition-colors text-neutral-700"
              >
                Anterior
              </a>
            )}
            {page < totalPages && (
              <a
                href={`/contacts?${new URLSearchParams({ ...(search ? { search } : {}), page: String(page + 1) })}`}
                className="px-3 py-1.5 text-xs rounded-lg border border-neutral-200 hover:bg-neutral-50 transition-colors text-neutral-700"
              >
                Próxima
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
