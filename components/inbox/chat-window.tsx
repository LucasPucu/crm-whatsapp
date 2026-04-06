import { ChatPane } from './chat-pane'
import type { ConversationWithContact } from '@/services/conversation.service'
import type { Message } from '@prisma/client'

type Props = {
  conversation: ConversationWithContact
  messages:     Message[]
}

/**
 * ChatWindow — Server Component thin.
 *
 * Renderiza o header estático (nome + telefone do contato) e delega
 * toda a interatividade ao ChatPane (Client Component).
 *
 * Separação intencional: dados chegam do servidor sem loading state,
 * scroll/realtime/estado local pertencem ao cliente.
 */
export function ChatWindow({ conversation, messages }: Props) {
  const { contact } = conversation

  return (
    <div className="flex flex-col h-full">
      {/* Header estático */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-neutral-200 bg-white shrink-0">
        <div className="w-8 h-8 rounded-full bg-neutral-200 flex items-center justify-center shrink-0">
          <span className="text-xs font-medium text-neutral-600">
            {contact.name.slice(0, 2).toUpperCase()}
          </span>
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-neutral-900 truncate">{contact.name}</p>
          <p className="text-xs text-neutral-400 truncate">{contact.phoneNumber}</p>
        </div>
      </div>

      {/* Área interativa */}
      <ChatPane conversation={conversation} initialMessages={messages} />
    </div>
  )
}
