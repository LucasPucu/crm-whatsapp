'use client'

import { createContext, useContext, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useSocket } from '@/hooks/use-socket'
import type { SocketStatus, ServerToClientEvents } from '@/hooks/use-socket'

// =============================================================================
// Tipos do contexto
// =============================================================================

type MessageNewData    = Parameters<ServerToClientEvents['message:new']>[0]
type MessageStatusData = Parameters<ServerToClientEvents['message:status']>[0]

type RealtimeContextValue = {
  /** Registra handler para message:new. Retorna função de cleanup. */
  onMessageNew:    (fn: (data: MessageNewData)    => void) => () => void
  /** Registra handler para message:status. Retorna função de cleanup. */
  onMessageStatus: (fn: (data: MessageStatusData) => void) => () => void
  status: SocketStatus
}

// =============================================================================
// Contexto
// =============================================================================

const RealtimeContext = createContext<RealtimeContextValue | null>(null)

export function useRealtime(): RealtimeContextValue {
  const ctx = useContext(RealtimeContext)
  if (!ctx) throw new Error('useRealtime must be used inside RealtimeProvider')
  return ctx
}

// =============================================================================
// Provider
//
// Única conexão Socket.io do dashboard. Componentes filhos (ChatPane)
// se registram via useRealtime() para receber eventos sem criar novas conexões.
//
// router.refresh() é chamado para eventos de conversa e para message:new —
// isso atualiza a sidebar (unreadCount, lastMessage, ordenação).
// O ChatPane trata message:new localmente para evitar scroll jump.
// =============================================================================

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()

  const messageNewHandlers    = useRef(new Set<(d: MessageNewData)    => void>())
  const messageStatusHandlers = useRef(new Set<(d: MessageStatusData) => void>())

  const { status } = useSocket({
    onMessageNew: (data) => {
      messageNewHandlers.current.forEach((h) => h(data))
      router.refresh()
    },
    onMessageStatus: (data) => {
      // Não justifica router.refresh() — afeta apenas o ícone da bolinha
      messageStatusHandlers.current.forEach((h) => h(data))
    },
    onConversationUpdated:  () => { router.refresh() },
    onConversationResolved: () => { router.refresh() },
    onConversationAssigned: () => { router.refresh() },
  })

  const onMessageNew = useCallback((fn: (data: MessageNewData) => void) => {
    messageNewHandlers.current.add(fn)
    return () => { messageNewHandlers.current.delete(fn) }
  }, [])

  const onMessageStatus = useCallback((fn: (data: MessageStatusData) => void) => {
    messageStatusHandlers.current.add(fn)
    return () => { messageStatusHandlers.current.delete(fn) }
  }, [])

  return (
    <RealtimeContext.Provider value={{ onMessageNew, onMessageStatus, status }}>
      {(status === 'disconnected' || status === 'error') && (
        <div className="fixed top-0 left-0 right-0 z-50 flex items-center justify-center
                        py-1.5 bg-amber-50 border-b border-amber-200 pointer-events-none">
          <span className="text-xs font-medium text-amber-700">
            {status === 'error'
              ? 'Conexão em tempo real encerrada. Recarregue a página.'
              : 'Reconectando…'}
          </span>
        </div>
      )}
      {children}
    </RealtimeContext.Provider>
  )
}
