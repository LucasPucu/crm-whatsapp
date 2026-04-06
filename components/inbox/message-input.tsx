'use client'

import { useState, useRef, useEffect } from 'react'
import { SendHorizonal, Loader2 } from 'lucide-react'
import { clsx } from 'clsx'
import type { Message } from '@prisma/client'

type Props = {
  conversationId: string
  /** Chamado com o objeto Message retornado pela API após envio bem-sucedido. */
  onMessageSent?: (message: Message) => void
}

export function MessageInput({ conversationId, onMessageSent }: Props) {
  const [body,    setBody]    = useState('')
  const [error,   setError]   = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const canSend = body.trim().length > 0 && !sending

  // Foco automático ao montar e ao trocar de conversa
  useEffect(() => {
    textareaRef.current?.focus()
  }, [conversationId])

  // Enter sem Shift envia; Shift+Enter insere nova linha
  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (canSend) void handleSend()
    }
  }

  // Auto-resize do textarea conforme o conteúdo cresce (máx 120px)
  function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setBody(e.target.value)
    resizeTextarea(e.target)
  }

  function resizeTextarea(el: HTMLTextAreaElement) {
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`
  }

  function clearTextarea() {
    setBody('')
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }
  }

  // Restaura o texto após falha de envio e recalcula a altura no próximo frame
  // (o DOM precisa atualizar com o novo value antes de ler scrollHeight)
  function restoreText(text: string) {
    setBody(text)
    requestAnimationFrame(() => {
      if (textareaRef.current) resizeTextarea(textareaRef.current)
    })
  }

  async function handleSend() {
    const text = body.trim()
    if (!text || sending) return

    setError(null)
    setSending(true)
    clearTextarea()

    try {
      const res = await fetch(`/api/conversations/${conversationId}/messages`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ body: text }),
      })

      if (!res.ok) {
        restoreText(text)
        setError('Falha ao enviar. Tente novamente.')
        return
      }

      const message = await res.json() as Message
      onMessageSent?.(message)
    } catch {
      restoreText(text)
      setError('Falha de conexão. Tente novamente.')
    } finally {
      setSending(false)
      textareaRef.current?.focus()
    }
  }

  return (
    <div className="border-t border-neutral-200 bg-white px-4 py-3 shrink-0">
      {error && (
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs text-red-600">{error}</p>
          <button
            onClick={() => setError(null)}
            className="text-xs text-neutral-400 hover:text-neutral-600 ml-3 shrink-0"
          >
            Fechar
          </button>
        </div>
      )}

      <div className="flex items-end gap-2">
        <textarea
          ref={textareaRef}
          value={body}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="Digite uma mensagem… (Enter para enviar, Shift+Enter para nova linha)"
          rows={1}
          disabled={sending}
          className={clsx(
            'flex-1 resize-none text-sm rounded-xl border border-neutral-200 bg-neutral-50',
            'px-3.5 py-2.5 text-neutral-900 placeholder-neutral-400',
            'focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:border-transparent',
            'disabled:opacity-60 transition-colors max-h-[120px] overflow-y-auto',
          )}
        />

        <button
          onClick={() => void handleSend()}
          disabled={!canSend}
          title="Enviar mensagem"
          className={clsx(
            'shrink-0 w-9 h-9 rounded-xl flex items-center justify-center transition-colors',
            canSend
              ? 'bg-neutral-900 text-white hover:bg-neutral-800 active:bg-neutral-950'
              : 'bg-neutral-100 text-neutral-400 cursor-not-allowed',
          )}
        >
          {sending
            ? <Loader2 size={15} className="animate-spin" />
            : <SendHorizonal size={16} strokeWidth={1.75} />
          }
        </button>
      </div>
    </div>
  )
}
