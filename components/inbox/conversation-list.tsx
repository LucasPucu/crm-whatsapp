import { ConversationItem } from './conversation-item'
import type { ConversationWithContact } from '@/services/conversation.service'

type Props = {
  conversations: ConversationWithContact[]
  activeId?: string
}

export function ConversationList({ conversations, activeId }: Props) {
  if (conversations.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 text-center">
        <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center mb-3">
          <span className="text-neutral-400 text-lg">💬</span>
        </div>
        <p className="text-sm font-medium text-neutral-600">Nenhuma conversa</p>
        <p className="text-xs text-neutral-400 mt-1">
          As conversas do WhatsApp aparecerão aqui
        </p>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto">
      {conversations.map((conversation) => (
        <ConversationItem
          key={conversation.id}
          conversation={conversation}
          isActive={conversation.id === activeId}
        />
      ))}
    </div>
  )
}
