import { Worker, type Job } from 'bullmq'
import { createRedisConnection } from '@/lib/redis'
import { prisma } from '@/lib/prisma'
import { contactService } from '@/services/contact.service'
import { conversationService } from '@/services/conversation.service'
import { messageService } from '@/services/message.service'
import { QUEUE_NAMES } from './index'

// =============================================================================
// Tipos do payload bruto recebido da Meta
// Ref: https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/payload-examples
// =============================================================================

export type WhatsAppInboundJobData = {
  object: string
  entry: WhatsAppEntry[]
}

type WhatsAppEntry = {
  id: string
  changes: WhatsAppChange[]
}

type WhatsAppChange = {
  field: string
  value: WhatsAppValue
}

type WhatsAppValue = {
  messaging_product: string
  metadata: { display_phone_number: string; phone_number_id: string }
  contacts?: Array<{ profile: { name: string }; wa_id: string }>
  messages?: WhatsAppMessage[]
  statuses?: WhatsAppStatus[]
}

type WhatsAppMessage = {
  id: string   // wamid
  from: string
  timestamp: string
  type: 'text' | 'image' | 'audio' | 'video' | 'document' | 'template'
  text?:     { body: string }
  image?:    { id: string; mime_type: string; sha256: string }
  audio?:    { id: string; mime_type: string }
  video?:    { id: string; mime_type: string; sha256: string }
  document?: { id: string; filename: string; mime_type: string }
}

type WhatsAppStatus = {
  id: string   // wamid da mensagem enviada
  status: 'sent' | 'delivered' | 'read' | 'failed'
  timestamp: string
  recipient_id: string
}

// Mapeamento de tipo Meta → enum Prisma
const MESSAGE_TYPE_MAP: Record<string, 'TEXT' | 'IMAGE' | 'AUDIO' | 'VIDEO' | 'DOCUMENT'> = {
  text:     'TEXT',
  image:    'IMAGE',
  audio:    'AUDIO',
  video:    'VIDEO',
  document: 'DOCUMENT',
}

// Mapeamento de status Meta → enum Prisma
const STATUS_MAP: Record<string, 'SENT' | 'DELIVERED' | 'READ' | 'FAILED'> = {
  sent:      'SENT',
  delivered: 'DELIVERED',
  read:      'READ',
  failed:    'FAILED',
}

// =============================================================================
// Processamento principal
// =============================================================================

async function processInboundJob(job: Job<WhatsAppInboundJobData>): Promise<void> {
  const { entry } = job.data

  for (const e of entry) {
    for (const change of e.changes) {
      if (change.field !== 'messages') continue

      const { value } = change

      if (value.statuses?.length) {
        for (const statusUpdate of value.statuses) {
          await handleStatusUpdate(statusUpdate)
        }
      }

      if (value.messages?.length) {
        // Resolve a organização uma vez por change — todos os messages no mesmo
        // change compartilham o mesmo phone_number_id
        const organization = await resolveOrganization(value.metadata.phone_number_id)
        if (!organization) continue

        const contactInfo = value.contacts?.[0]

        for (const msg of value.messages) {
          await handleIncomingMessage(msg, contactInfo, organization)
        }
      }
    }
  }
}

// Atualiza o status de uma mensagem enviada via webhook de status da Meta.
// Passa organizationId como null: o service resolve e valida internamente a partir
// do wamid, evitando uma query de lookup extra aqui no worker.
async function handleStatusUpdate(status: WhatsAppStatus): Promise<void> {
  const prismaStatus = STATUS_MAP[status.status]
  if (!prismaStatus) return

  await messageService.updateStatus(null, status.id, prismaStatus)
}

// Processa uma nova mensagem recebida do WhatsApp
async function handleIncomingMessage(
  msg: WhatsAppMessage,
  contactInfo: { profile: { name: string }; wa_id: string } | undefined,
  organization: { id: string },
): Promise<void> {
  const { id: organizationId } = organization
  const phoneNumber = msg.from
  const contactName = contactInfo?.profile?.name ?? phoneNumber

  // Busca ou cria contato (trata race condition internamente)
  const { contact } = await contactService.findOrCreate(organizationId, phoneNumber, contactName)

  // Busca ou cria conversa ativa (trata race condition internamente)
  const { conversation } = await conversationService.findOrCreate(organizationId, contact.id)

  // Cria a mensagem, atualiza a conversa e emite os eventos corretos
  // (idempotente: se o wamid já existe, retorna a mensagem existente sem efeitos)
  await messageService.createInbound(organizationId, {
    conversationId: conversation.id,
    whatsappId:     msg.id,
    type:           MESSAGE_TYPE_MAP[msg.type] ?? 'TEXT',
    body:           msg.text?.body,
  })
}

// =============================================================================
// Helpers internos — resolução de IDs de infraestrutura
// (acesso direto ao Prisma justificado: são lookups de infra, não lógica de domínio)
// =============================================================================

// Busca a organização pelo phone_number_id configurado na Meta.
// Retorna null e loga warning se não encontrado — o job deve continuar sem falhar,
// pois outros changes no mesmo payload podem ser válidos.
async function resolveOrganization(
  phoneNumberId: string,
): Promise<{ id: string } | null> {
  const org = await prisma.organization.findFirst({
    where:  { waPhoneNumberId: phoneNumberId },
    select: { id: true },
  })

  if (!org) {
    console.warn('[InboundWorker] No organization found for phoneNumberId:', phoneNumberId)
  }

  return org
}

// =============================================================================
// Criação do worker
// =============================================================================

export function createInboundWorker(): Worker {
  const worker = new Worker<WhatsAppInboundJobData>(
    QUEUE_NAMES.WHATSAPP_INBOUND,
    processInboundJob,
    {
      connection:  createRedisConnection(),
      concurrency: 5,
    },
  )

  worker.on('completed', (job) => {
    console.log(`[InboundWorker] Job ${job.id} completed`)
  })

  worker.on('failed', (job, err) => {
    console.error(`[InboundWorker] Job ${job?.id} failed:`, err.message)
  })

  return worker
}
