import Link from 'next/link'
import { clsx } from 'clsx'
import { formatConversationDate } from '@/lib/format'
import type { ConversationWithContact } from '@/services/conversation.service'

type Props = {
  conversations: ConversationWithContact[]
}

const STATUS_LABEL: Record<string, string> = {
  PENDING:  'Pendente',
  OPEN:     'Aberta',
  RESOLVED: 'Resolvida',
  ARCHIVED: 'Arquivada',
}

const STATUS_STYLE: Record<string, string> = {
  PENDING:  'bg-amber-50 text-amber-700 border-amber-200',
  OPEN:     'bg-emerald-50 text-emerald-700 border-emerald-200',
  RESOLVED: 'bg-neutral-100 text-neutral-500 border-neutral-200',
  ARCHIVED: 'bg-neutral-50 text-neutral-400 border-neutral-100',
}

export function ContactConversationsList({ conversations }: Props) {
  if (conversations.length === 0) {
    return (
      <p className="text-sm text-neutral-400 py-4 text-center">
        Nenhuma conversa registrada
      </p>
    )
  }

  return (
    <div className="divide-y divide-neutral-100">
      {conversations.map((conversation) => (
        <Link
          key={conversation.id}
          href={`/inbox/${conversation.id}`}
          className="flex items-center justify-between gap-3 py-3 hover:bg-neutral-50 -mx-5 px-5 transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={clsx(
                'shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded border',
                STATUS_STYLE[conversation.status] ?? STATUS_STYLE.ARCHIVED,
              )}
            >
              {STATUS_LABEL[conversation.status] ?? conversation.status}
            </span>
            {conversation.unreadCount > 0 && (
              <span className="shrink-0 min-w-[18px] h-[18px] px-1 rounded-full bg-neutral-900
                               text-white text-[10px] font-medium flex items-center justify-center">
                {conversation.unreadCount > 99 ? '99+' : conversation.unreadCount}
              </span>
            )}
          </div>
          <span className="text-xs text-neutral-400 shrink-0">
            {formatConversationDate(conversation.lastMessageAt)}
          </span>
        </Link>
      ))}
    </div>
  )
}
