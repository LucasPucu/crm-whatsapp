import { auth } from '@/lib/auth'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { contactService } from '@/services/contact.service'
import { conversationService } from '@/services/conversation.service'
import { ContactDetailCard } from '@/components/contacts/contact-detail-card'
import { ContactConversationsList } from '@/components/contacts/contact-conversations-list'
import { ContactTasks } from '@/components/contacts/contact-tasks'

type Props = {
  params: Promise<{ id: string }>
}

export default async function ContactDetailPage({ params }: Props) {
  const session = await auth()
  if (!session) redirect('/login')

  const { id } = await params
  const orgId  = session.user.organizationId

  // Valida o contato primeiro — falha rápido se não existir ou não pertencer à org
  const contact = await contactService.findById(orgId, id)
  if (!contact) notFound()

  // Conversas do contato — busca após confirmar que o contato existe
  // Tarefas são buscadas dentro de ContactTasks (Server Component filho)
  const { items: conversations } = await conversationService.list(orgId, {
    contactId: id,
    pageSize:  10,
  })

  return (
    <div className="px-6 py-6 max-w-4xl mx-auto">
      {/* Breadcrumb */}
      <Link
        href="/contacts"
        className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-neutral-700 transition-colors mb-6"
      >
        <ChevronLeft size={13} strokeWidth={2} />
        Contatos
      </Link>

      {/* Linha superior: dados + conversas */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_1.2fr] gap-5 mb-5">
        {/* Coluna esquerda: dados do contato */}
        <ContactDetailCard contact={contact} />

        {/* Coluna direita: conversas */}
        <div className="bg-white rounded-xl border border-neutral-200 px-5 py-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-neutral-900">Conversas</h3>
            <span className="text-xs text-neutral-400">{conversations.length}</span>
          </div>
          <ContactConversationsList conversations={conversations} />
        </div>
      </div>

      {/* Linha inferior: tarefas em largura total */}
      <ContactTasks organizationId={orgId} contactId={id} />
    </div>
  )
}
