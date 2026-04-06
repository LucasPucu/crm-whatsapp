import { Queue } from 'bullmq'
import { createRedisConnection } from '@/lib/redis'

// =============================================================================
// Instâncias das filas BullMQ
//
// Cada fila usa uma conexão Redis dedicada (não o singleton).
// As filas são singletons por processo — lazy initialization via closure.
// =============================================================================

// Nomes das filas como constantes para evitar typos
export const QUEUE_NAMES = {
  WHATSAPP_INBOUND: 'whatsapp-inbound',
  WHATSAPP_OUTBOUND: 'whatsapp-outbound',
} as const

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES]

// ─── Fila: mensagens recebidas do WhatsApp ────────────────────────────────────
// Payload: webhook bruto da Meta
let _inboundQueue: Queue | null = null
export function getInboundQueue(): Queue {
  if (!_inboundQueue) {
    _inboundQueue = new Queue(QUEUE_NAMES.WHATSAPP_INBOUND, {
      connection: createRedisConnection(),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: { count: 100 },   // Mantém últimos 100 jobs concluídos
        removeOnFail: { count: 500 },        // Mantém últimos 500 jobs falhos para debug
      },
    })
  }
  return _inboundQueue
}

// ─── Fila: mensagens a enviar para o WhatsApp ────────────────────────────────
// Payload: messageId + dados do destinatário
let _outboundQueue: Queue | null = null
export function getOutboundQueue(): Queue {
  if (!_outboundQueue) {
    _outboundQueue = new Queue(QUEUE_NAMES.WHATSAPP_OUTBOUND, {
      connection: createRedisConnection(),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 3000 },
        removeOnComplete: { count: 100 },
        removeOnFail: { count: 500 },
      },
    })
  }
  return _outboundQueue
}
