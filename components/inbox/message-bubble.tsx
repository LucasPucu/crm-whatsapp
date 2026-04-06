import { clsx } from 'clsx'
import { Check, CheckCheck, Clock, AlertCircle } from 'lucide-react'
import { formatMessageTime } from '@/lib/format'
import type { Message } from '@prisma/client'

type Props = {
  message: Message
}

// Ícone de status para mensagens outbound
function StatusIcon({ status }: { status: Message['status'] }) {
  switch (status) {
    case 'PENDING':
      return <Clock size={11} className="text-neutral-400" />
    case 'SENT':
      return <Check size={11} className="text-neutral-400" />
    case 'DELIVERED':
      return <CheckCheck size={11} className="text-neutral-400" />
    case 'READ':
      return <CheckCheck size={11} className="text-blue-500" />
    case 'FAILED':
      return <AlertCircle size={11} className="text-red-500" />
  }
}

export function MessageBubble({ message }: Props) {
  const isOutbound = message.direction === 'OUTBOUND'

  return (
    <div
      className={clsx(
        'flex',
        isOutbound ? 'justify-end' : 'justify-start',
      )}
    >
      <div
        className={clsx(
          'max-w-[72%] rounded-2xl px-3.5 py-2.5',
          isOutbound
            ? 'bg-neutral-900 text-white rounded-br-sm'
            : 'bg-white text-neutral-900 border border-neutral-200 rounded-bl-sm',
        )}
      >
        {/* Corpo da mensagem */}
        {message.body ? (
          <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
            {message.body}
          </p>
        ) : (
          // Mídia não suportada na UI ainda
          <p className={clsx(
            'text-sm italic',
            isOutbound ? 'text-neutral-400' : 'text-neutral-400',
          )}>
            [mídia]
          </p>
        )}

        {/* Rodapé: hora + status (outbound) */}
        <div
          className={clsx(
            'flex items-center gap-1 mt-1',
            isOutbound ? 'justify-end' : 'justify-start',
          )}
        >
          <span
            className={clsx(
              'text-[11px]',
              isOutbound ? 'text-neutral-400' : 'text-neutral-400',
            )}
          >
            {formatMessageTime(message.createdAt)}
          </span>
          {isOutbound && <StatusIcon status={message.status} />}
        </div>
      </div>
    </div>
  )
}
