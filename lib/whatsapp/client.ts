// =============================================================================
// WhatsApp Cloud API — HTTP Client
// Documentação: https://developers.facebook.com/docs/whatsapp/cloud-api
// =============================================================================

const BASE_URL = 'https://graph.facebook.com/v21.0'

// Resposta padrão de sucesso da API Meta ao enviar mensagem
export type SendMessageResponse = {
  messaging_product: 'whatsapp'
  contacts: Array<{ input: string; wa_id: string }>
  messages: Array<{ id: string }>  // wamid
}

type RequestContext = {
  phoneNumberId: string
  accessToken: string
}

// Executa uma requisição autenticada à API da Meta
async function request<T>(
  path: string,
  options: RequestInit,
  context: RequestContext,
): Promise<T> {
  const url = `${BASE_URL}/${context.phoneNumberId}${path}`

  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${context.accessToken}`,
      ...options.headers,
    },
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new WhatsAppApiError(
      response.status,
      (error as any)?.error?.message ?? `HTTP ${response.status}`,
      error,
    )
  }

  return response.json() as Promise<T>
}

// =============================================================================
// Envio de mensagem de texto simples
// =============================================================================
export async function sendTextMessage(params: {
  to: string
  body: string
  phoneNumberId: string
  accessToken: string
}): Promise<SendMessageResponse> {
  return request<SendMessageResponse>(
    '/messages',
    {
      method: 'POST',
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: params.to,
        type: 'text',
        text: { body: params.body, preview_url: false },
      }),
    },
    { phoneNumberId: params.phoneNumberId, accessToken: params.accessToken },
  )
}

// =============================================================================
// Envio de mensagem de template (necessário para janela de 24h expirada)
// =============================================================================
export async function sendTemplateMessage(params: {
  to: string
  templateName: string
  languageCode: string
  components?: unknown[]
  phoneNumberId: string
  accessToken: string
}): Promise<SendMessageResponse> {
  return request<SendMessageResponse>(
    '/messages',
    {
      method: 'POST',
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: params.to,
        type: 'template',
        template: {
          name: params.templateName,
          language: { code: params.languageCode },
          components: params.components ?? [],
        },
      }),
    },
    { phoneNumberId: params.phoneNumberId, accessToken: params.accessToken },
  )
}

// =============================================================================
// Marcação de mensagem como lida
// =============================================================================
export async function markMessageAsRead(params: {
  whatsappId: string
  phoneNumberId: string
  accessToken: string
}): Promise<void> {
  await request(
    '/messages',
    {
      method: 'POST',
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        status: 'read',
        message_id: params.whatsappId,
      }),
    },
    { phoneNumberId: params.phoneNumberId, accessToken: params.accessToken },
  )
}

// =============================================================================
// Erro customizado para falhas da API Meta
// =============================================================================
export class WhatsAppApiError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly body: unknown,
  ) {
    super(message)
    this.name = 'WhatsAppApiError'
  }
}
