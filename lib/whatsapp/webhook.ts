import { createHmac, timingSafeEqual } from 'crypto'

// =============================================================================
// Validação de webhooks recebidos da Meta
// =============================================================================

// ─── Verificação do token (GET — challenge da Meta durante setup) ─────────────
// A Meta envia uma requisição GET com hub.mode, hub.challenge e hub.verify_token
// para confirmar que o endpoint é legítimo.

type VerifyParams = {
  mode: string | null
  token: string | null
  challenge: string | null
}

export function verifyWebhookChallenge(params: VerifyParams): string | null {
  const { mode, token, challenge } = params

  if (mode !== 'subscribe') return null
  if (!challenge) return null

  const expectedToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN
  if (!expectedToken) {
    throw new Error('WHATSAPP_WEBHOOK_VERIFY_TOKEN is not configured')
  }

  if (token !== expectedToken) return null

  return challenge
}

// ─── Validação de assinatura HMAC (POST — mensagens recebidas) ───────────────
// A Meta assina o payload com SHA-256 usando o App Secret.
// O header X-Hub-Signature-256 contém: "sha256=<hex_digest>"
// Ref: https://developers.facebook.com/docs/messenger-platform/webhooks#validate-payloads

export async function validateWebhookSignature(
  request: Request,
): Promise<{ valid: boolean; body: string }> {
  const signature = request.headers.get('x-hub-signature-256')
  const body = await request.text()

  if (!signature) {
    return { valid: false, body }
  }

  const appSecret = process.env.WHATSAPP_APP_SECRET
  if (!appSecret) {
    throw new Error('WHATSAPP_APP_SECRET is not configured')
  }

  // Computa o HMAC esperado
  const expectedSignature = 'sha256=' + createHmac('sha256', appSecret)
    .update(body, 'utf8')
    .digest('hex')

  // Normaliza para lowercase: a Meta envia o hex em lowercase,
  // mas normalizar previne falsos negativos por divergência de case.
  const normalizedSignature = signature.toLowerCase()
  const normalizedExpected  = expectedSignature.toLowerCase()

  // timingSafeEqual previne timing attacks — ambos os buffers devem ter o mesmo encoding
  const sigBuffer      = Buffer.from(normalizedSignature, 'utf8')
  const expectedBuffer = Buffer.from(normalizedExpected,  'utf8')

  if (sigBuffer.length !== expectedBuffer.length) {
    return { valid: false, body }
  }

  const valid = timingSafeEqual(sigBuffer, expectedBuffer)
  return { valid, body }
}
