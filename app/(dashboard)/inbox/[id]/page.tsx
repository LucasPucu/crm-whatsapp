import { auth } from '@/lib/auth'
import { redirect, notFound } from 'next/navigation'
import { conversationService } from '@/services/conversation.service'
import { messageService } from '@/services/message.service'
import { ConversationList } from '@/components/inbox/conversation-list'
import { ChatWindow } from '@/components/inbox/chat-window'

type Props = {
  params: Promise<{ id: string }>
}

export default async function InboxConversationPage({ params }: Props) {
  const session = await auth()
  if (!session) redirect('/login')

  const { id } = await params
  const orgId = session.user.organizationId

  // Valida a conversa antes de qualquer outra operação.
  // listHistory também valida ownership internamente — se rodasse em paralelo
  // com findById=null, lançaria erro de infraestrutura em vez de 404.
  const conversation = await conversationService.findById(orgId, id)
  if (!conversation) notFound()

  // Agora que confirmamos que a conversa existe e pertence à org,
  // busca histórico e zera não lidas em paralelo.
  // markAsRead: fire-and-forget — falha não deve bloquear o render.
  const [messages] = await Promise.all([
    messageService.listHistory(orgId, id),
    conversationService.markAsRead(orgId, id).catch((err: unknown) => {
      console.error('[inbox] markAsRead failed:', err)
    }),
  ])

  // Lista de conversas buscada por último para não bloquear a validação acima.
  const { items: conversations } = await conversationService.list(orgId)

  return (
    <div className="flex h-full">
      {/* Sidebar: conversation list */}
      <aside className="w-80 shrink-0 border-r border-neutral-200 flex flex-col bg-white">
        <div className="px-4 py-3 border-b border-neutral-200">
          <h1 className="text-sm font-semibold text-neutral-900">Conversas</h1>
        </div>
        <ConversationList conversations={conversations} activeId={id} />
      </aside>

      {/* Main: chat */}
      <main className="flex-1 min-w-0">
        <ChatWindow conversation={conversation} messages={messages} />
      </main>
    </div>
  )
}
