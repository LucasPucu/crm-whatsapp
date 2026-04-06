import { Worker, type Job } from 'bullmq'
import { createRedisConnection } from '@/lib/redis'
import { prisma } from '@/lib/prisma'
import { messageService } from '@/services/message.service'
import { sendTextMessage } from '@/lib/whatsapp/client'
import { QUEUE_NAMES } from './index'

// =============================================================================
// Tipos do job de saída
// =============================================================================

export type WhatsAppOutboundJobData = {
  messageId:      string   // ID da Message no banco (status PENDING)
  to:             string   // Número de destino com DDI (ex: 5511999999999)
  body:           string   // Texto da mensagem
  organizationId: string
}

// =============================================================================
// Processamento de um job de envio
// =============================================================================

async function processOutboundJob(job: Job<WhatsAppOutboundJobData>): Promise<void> {
  const { messageId, to, body, organizationId } = job.data

  // Credenciais da Meta ficam na org — acesso direto ao Prisma justificado:
  // é um lookup de configuração de infraestrutura, não lógica de domínio.
  const org = await prisma.organization.findUnique({
    where:  { id: organizationId },
    select: { waPhoneNumberId: true, waAccessToken: true },
  })

  if (!org?.waPhoneNumberId || !org?.waAccessToken) {
    // Lança para acionar retry — credenciais podem ter sido configuradas depois
    throw new Error(`Organization ${organizationId} has no WhatsApp credentials configured`)
  }

  // Chama a API da Meta
  const result = await sendTextMessage({
    to,
    body,
    phoneNumberId: org.waPhoneNumberId,
    accessToken:   org.waAccessToken,
  })

  const wamid = result.messages[0]?.id
  if (!wamid) {
    // Meta respondeu sem wamid — resposta inesperada, aciona retry
    throw new Error(`Meta API returned no message ID for outbound message ${messageId}`)
  }

  // Registra wamid, marca como SENT e emite message.sent
  await messageService.markAsSent(organizationId, messageId, wamid)
}

// =============================================================================
// Criação do worker
// =============================================================================

export function createOutboundWorker(): Worker {
  const worker = new Worker<WhatsAppOutboundJobData>(
    QUEUE_NAMES.WHATSAPP_OUTBOUND,
    processOutboundJob,
    {
      connection:  createRedisConnection(),
      concurrency: 10,
    },
  )

  worker.on('completed', (job) => {
    console.log(`[OutboundWorker] Job ${job.id} completed — message sent`)
  })

  worker.on('failed', (job, err) => {
    console.error(
      `[OutboundWorker] Job ${job?.id} failed (attempt ${job?.attemptsMade}):`,
      err.message,
    )
    // Marca como FAILED no banco apenas quando todas as tentativas se esgotaram
    if (job && job.attemptsMade >= (job.opts.attempts ?? 3)) {
      void messageService.markAsFailed(job.data.organizationId, job.data.messageId).catch(
        (handlerErr) => console.error('[OutboundWorker] markAsFailed error:', handlerErr),
      )
    }
  })

  return worker
}
