'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { MessageBubble } from './message-bubble'
import { MessageInput } from './message-input'
import { useRealtime } from '@/components/providers/realtime-provider'
import type { ConversationWithContact } from '@/services/conversation.service'
import type { Message } from '@prisma/client'

type Props = {
  conversation:    ConversationWithContact
  initialMessages: Message[]
}

/**
 * ChatPane — Client Component responsável pela área interativa do chat.
 *
 * Estado local de mensagens:
 *   Fonte de verdade após a montagem. Novas mensagens são inseridas diretamente
 *   no state — nunca dependemos de router.refresh() para atualizar o chat.
 *   O router.refresh() do RealtimeProvider atualiza a sidebar, mas como
 *   conversation.id não muda, o useEffect de reset não dispara novamente.
 *
 * Scroll automático:
 *   - Ao abrir/trocar de conversa → instantâneo para o fim
 *   - Ao enviar mensagem → suave para o fim
 *   - Ao receber mensagem nova → suave para o fim, MAS SOMENTE se o usuário
 *     já estava perto do fim (< 80px). Se estiver lendo mais acima, não interrompe.
 *
 * Realtime:
 *   Usa useRealtime() — única conexão Socket.io do dashboard (no RealtimeProvider).
 *   Ao receber message:new para esta conversa, faz fetch da mensagem mais recente
 *   e insere no state local com verificação de duplicata.
 */
export function ChatPane({ conversation, initialMessages }: Props) {
  const { onMessageNew } = useRealtime()

  // Messages do banco chegam em ordem DESC (mais nova primeiro) — invertemos para ASC
  const [messages, setMessages] = useState<Message[]>(() => [...initialMessages].reverse())

  const scrollRef      = useRef<HTMLDivElement>(null)
  const bottomRef      = useRef<HTMLDivElement>(null)
  // Ref (não state) para não causar re-render ao mudar: true = está perto do fim
  const nearBottomRef  = useRef(true)
  // Ref para conversation.id atual — usada dentro de callbacks sem criar nova closure
  const conversationIdRef = useRef(conversation.id)

  // Mantém a ref de id sincronizada sem re-executar effects
  useEffect(() => {
    conversationIdRef.current = conversation.id
  })

  // ─── Helpers de scroll ───────────────────────────────────────────────────────

  const scrollToBottom = useCallback((behavior: ScrollBehavior) => {
    bottomRef.current?.scrollIntoView({ behavior, block: 'end' })
  }, [])

  function handleScroll() {
    const el = scrollRef.current
    if (!el) return
    nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
  }

  // ─── Reset ao trocar de conversa ─────────────────────────────────────────────

  useEffect(() => {
    setMessages([...initialMessages].reverse())
    nearBottomRef.current = true
    // 'instant': trocar de conversa não anima — comportamento esperado pelo usuário
    scrollToBottom('instant')
  // initialMessages omitido intencionalmente das deps.
  // O reset deve rodar apenas na troca de conversa (conversation.id),
  // não em cada router.refresh() que atualiza as props sem trocar de conversa.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversation.id, scrollToBottom])

  // ─── Scroll ao adicionar mensagens ───────────────────────────────────────────

  useEffect(() => {
    if (nearBottomRef.current) {
      scrollToBottom('smooth')
    }
  }, [messages.length, scrollToBottom])

  // ─── Realtime: novas mensagens desta conversa ─────────────────────────────────

  useEffect(() => {
    const unregister = onMessageNew(async (data) => {
      if (data.conversationId !== conversationIdRef.current) return

      try {
        const res = await fetch(
          `/api/conversations/${conversationIdRef.current}/messages?limit=1`,
        )
        if (!res.ok) return

        const json = await res.json() as { items: Message[] }
        const newest = json.items[0]
        if (!newest) return

        setMessages((prev) => {
          // Idempotência: o router.refresh() do RealtimeProvider pode ter chegado
          // primeiro e causado um re-render com initialMessages já incluindo esta mensagem.
          // O useEffect de reset (conversation.id) não rodou (id não mudou), então
          // o state local pode ou não ter a mensagem. Verificamos antes de inserir.
          if (prev.some((m) => m.id === newest.id)) return prev
          return [...prev, newest]
        })
      } catch {
        // Falha silenciosa: o router.refresh() do RealtimeProvider já atualizou
        // as initialMessages — na próxima troca de conversa o state estará correto
      }
    })

    return unregister
  }, [onMessageNew]) // onMessageNew é estável (useCallback no provider)

  // ─── Callback para MessageInput ───────────────────────────────────────────────

  const handleMessageSent = useCallback((message: Message) => {
    setMessages((prev) => {
      if (prev.some((m) => m.id === message.id)) return prev
      return [...prev, message]
    })
    // Envio próprio sempre rola para o fim
    nearBottomRef.current = true
  }, [])

  // ─── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-full min-h-0">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-1.5 bg-neutral-50 min-h-0"
      >
        {messages.length === 0 ? (
          <div className="flex flex-1 items-center justify-center">
            <p className="text-sm text-neutral-400">Nenhuma mensagem ainda</p>
          </div>
        ) : (
          messages.map((message) => (
            <MessageBubble key={message.id} message={message} />
          ))
        )}

        {/* Âncora invisível — alvo do scrollIntoView */}
        <div ref={bottomRef} aria-hidden="true" />
      </div>

      <MessageInput
        conversationId={conversation.id}
        onMessageSent={handleMessageSent}
      />
    </div>
  )
}
