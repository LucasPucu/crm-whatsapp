import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { conversationService } from '@/services/conversation.service'
import { ConversationList } from '@/components/inbox/conversation-list'

export default async function InboxPage() {
  const session = await auth()
  if (!session) redirect('/login')

  const { items: conversations } = await conversationService.list(
    session.user.organizationId,
  )

  return (
    <div className="flex h-full">
      {/* Sidebar: conversation list */}
      <aside className="w-80 shrink-0 border-r border-neutral-200 flex flex-col bg-white">
        <div className="px-4 py-3 border-b border-neutral-200">
          <h1 className="text-sm font-semibold text-neutral-900">Conversas</h1>
        </div>
        <ConversationList conversations={conversations} />
      </aside>

      {/* Main: empty state */}
      <main className="flex-1 flex items-center justify-center bg-neutral-50">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-3">
            <span className="text-neutral-400 text-xl">💬</span>
          </div>
          <p className="text-sm font-medium text-neutral-600">Selecione uma conversa</p>
          <p className="text-xs text-neutral-400 mt-1">
            Escolha uma conversa na lista para começar
          </p>
        </div>
      </main>
    </div>
  )
}
