import Link from 'next/link'
import { clsx } from 'clsx'
import { formatConversationDate } from '@/lib/format'
import type { ConversationWithContact } from '@/services/conversation.service'

type Props = {
  conversation: ConversationWithContact
  isActive: boolean
}

const STATUS_DOT: Record<string, string> = {
  PENDING:  'bg-amber-400',
  OPEN:     'bg-emerald-400',
  RESOLVED: 'bg-neutral-300',
  ARCHIVED: 'bg-neutral-200',
}

export function ConversationItem({ conversation, isActive }: Props) {
  const { contact } = conversation
  const initials = contact.name.slice(0, 2).toUpperCase()
  const hasUnread = conversation.unreadCount > 0

  return (
    <Link
      href={`/inbox/${conversation.id}`}
      className={clsx(
        'flex items-start gap-3 px-4 py-3.5 transition-colors border-b border-neutral-100',
        isActive
          ? 'bg-neutral-100'
          : 'hover:bg-neutral-50',
      )}
    >
      {/* Avatar */}
      <div className="relative shrink-0 mt-0.5">
        <div className="w-9 h-9 rounded-full bg-neutral-200 flex items-center justify-center">
          <span className="text-xs font-medium text-neutral-600">{initials}</span>
        </div>
        {/* Status dot */}
        <span
          className={clsx(
            'absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white',
            STATUS_DOT[conversation.status] ?? 'bg-neutral-300',
          )}
        />
      </div>

      {/* Conteúdo */}
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-2">
          <span
            className={clsx(
              'text-sm truncate',
              hasUnread ? 'font-semibold text-neutral-900' : 'font-medium text-neutral-700',
            )}
          >
            {contact.name}
          </span>
          <span className="text-xs text-neutral-400 shrink-0">
            {formatConversationDate(conversation.lastMessageAt)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 mt-0.5">
          <span className="text-xs text-neutral-500 truncate">
            {contact.phoneNumber}
          </span>

          {/* Badge de não lidas */}
          {hasUnread && (
            <span className="shrink-0 min-w-[18px] h-[18px] px-1 rounded-full bg-neutral-900
                             text-white text-[10px] font-medium flex items-center justify-center">
              {conversation.unreadCount > 99 ? '99+' : conversation.unreadCount}
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
