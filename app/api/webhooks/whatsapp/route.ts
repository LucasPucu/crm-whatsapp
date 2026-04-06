import { createHash } from 'crypto'
import { verifyWebhookChallenge, validateWebhookSignature } from '@/lib/whatsapp/webhook'
import { getInboundQueue } from '@/lib/queues/index'
import type { WhatsAppInboundJobData } from '@/lib/queues/whatsapp-inbound.queue'

// =============================================================================
// GET /api/webhooks/whatsapp
//
// Endpoint de verificação do webhook pela Meta.
// Chamado uma única vez durante a configuração no Meta for Developers.
// =============================================================================
export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url)

  const challenge = verifyWebhookChallenge({
    mode:      searchParams.get('hub.mode'),
    token:     searchParams.get('hub.verify_token'),
    challenge: searchParams.get('hub.challenge'),
  })

  if (!challenge) {
    return new Response('Forbidden', { status: 403 })
  }

  // A Meta exige que o challenge seja retornado como texto puro com status 200
  return new Response(challenge, { status: 200 })
}

// =============================================================================
// POST /api/webhooks/whatsapp
//
// Recebe eventos do WhatsApp (mensagens, status, etc.)
// REGRA CRÍTICA: responder 200 o mais rápido possível.
// A Meta considera falha se não receber 200 em menos de ~20s e faz retry.
// Todo processamento vai para a fila.
// =============================================================================
export async function POST(request: Request): Promise<Response> {
  // 1. Valida assinatura HMAC — rejeita payloads não assinados pela Meta
  const { valid, body } = await validateWebhookSignature(request)

  if (!valid) {
    // Não logar o body aqui — pode conter dados pessoais
    console.warn('[WhatsApp Webhook] Invalid signature — request rejected')
    return new Response('Forbidden', { status: 403 })
  }

  // 2. Parse do body (já lido como texto pela validação)
  let payload: WhatsAppInboundJobData
  try {
    payload = JSON.parse(body) as WhatsAppInboundJobData
  } catch {
    return new Response('Bad Request', { status: 400 })
  }

  // 3. Filtra apenas eventos de WhatsApp (a Meta pode enviar outros tipos)
  if (payload.object !== 'whatsapp_business_account') {
    return new Response('OK', { status: 200 })
  }

  // 4. Enfileira para processamento assíncrono
  // DECISÃO: retornamos 200 mesmo se o Redis falhar.
  // Motivo: se retornarmos 500, a Meta faz retry exponencial, podendo causar
  // flood de requisições. É preferível logar a falha e investigar via logs
  // do que deixar a Meta acumular retries. O payload pode ser reprocessado
  // manualmente se necessário.
  //
  // jobId derivado do hash SHA-1 do body para idempotência:
  // se a Meta reenviar exatamente o mesmo payload (retry), o BullMQ ignora o job
  // duplicado em vez de processar duas vezes.
  const jobId = 'wa-' + createHash('sha1').update(body).digest('hex')
  try {
    await getInboundQueue().add('webhook', payload, { jobId })
  } catch (err) {
    // Redis indisponível — loga para alerta operacional mas não falha o webhook
    console.error('[WhatsApp Webhook] Failed to enqueue job', jobId, err)
  }

  // 5. Responde imediatamente — sempre
  return new Response('OK', { status: 200 })
}
