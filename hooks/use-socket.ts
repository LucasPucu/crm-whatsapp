'use client'

import { useEffect, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'

// Eventos que o servidor emite para o cliente
export type ServerToClientEvents = {
  'message:new': (data: {
    messageId:      string
    conversationId: string
    contactId:      string
  }) => void
  'message:status': (data: {
    whatsappId: string
    status:     string
  }) => void
  'conversation:updated':  (data: { conversationId: string }) => void
  'conversation:resolved': (data: { conversationId: string }) => void
  'conversation:assigned': (data: { conversationId: string }) => void
}

export type SocketStatus = 'connecting' | 'connected' | 'disconnected' | 'error'

type UseSocketOptions = {
  onMessageNew?:           (data: Parameters<ServerToClientEvents['message:new']>[0]) => void
  onMessageStatus?:        (data: Parameters<ServerToClientEvents['message:status']>[0]) => void
  onConversationUpdated?:  (data: Parameters<ServerToClientEvents['conversation:updated']>[0]) => void
  onConversationResolved?: (data: Parameters<ServerToClientEvents['conversation:resolved']>[0]) => void
  onConversationAssigned?: (data: Parameters<ServerToClientEvents['conversation:assigned']>[0]) => void
}

type UseSocketResult = {
  status: SocketStatus
}

/**
 * Conecta ao servidor Socket.io e registra listeners de eventos.
 *
 * Autenticação: o navegador envia o cookie de sessão do NextAuth automaticamente
 * no upgrade HTTP para WebSocket — sem necessidade de expor o JWT bruto.
 *
 * Retorna o status da conexão para que a UI possa exibir indicadores.
 * A conexão é criada uma única vez por montagem e destruída no cleanup.
 */
export function useSocket(options: UseSocketOptions = {}): UseSocketResult {
  // Ref evita que callbacks desatualizados sejam capturados no closure do effect
  const optionsRef = useRef(options)
  optionsRef.current = options

  const [status, setStatus] = useState<SocketStatus>('connecting')

  useEffect(() => {
    const socket: Socket = io({
      path:                 '/api/socket',
      withCredentials:      true,
      reconnection:         true,
      reconnectionAttempts: 5,
      reconnectionDelay:    1000,
      reconnectionDelayMax: 10000,
      transports:           ['websocket', 'polling'],
    })

    socket.on('connect', () => {
      setStatus('connected')
    })

    socket.on('connect_error', () => {
      setStatus('error')
    })

    socket.on('disconnect', (reason) => {
      // 'io server disconnect' = encerramento intencional pelo servidor (auth expirada)
      // demais motivos = rede/timeout — socket.io tenta reconectar automaticamente
      setStatus(reason === 'io server disconnect' ? 'error' : 'disconnected')
    })

    socket.on('reconnect', () => {
      setStatus('connected')
    })

    socket.on('message:new',           (d) => optionsRef.current.onMessageNew?.(d))
    socket.on('message:status',        (d) => optionsRef.current.onMessageStatus?.(d))
    socket.on('conversation:updated',  (d) => optionsRef.current.onConversationUpdated?.(d))
    socket.on('conversation:resolved', (d) => optionsRef.current.onConversationResolved?.(d))
    socket.on('conversation:assigned', (d) => optionsRef.current.onConversationAssigned?.(d))

    return () => {
      socket.disconnect()
    }
  }, []) // conexão única por montagem

  return { status }
}
