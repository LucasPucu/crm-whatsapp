import { redis, redisSub } from '@/lib/redis'
import type {
  DomainEventMap,
  DomainEventName,
  DomainEventEnvelope,
} from './types'

// Canal Redis onde todos os eventos são publicados
// Um único canal com envelope tipado é mais simples que um canal por evento
// para o volume esperado neste sistema
const CHANNEL = 'crm:events'

type EventHandler<T extends DomainEventName> = (
  payload: DomainEventMap[T],
) => Promise<void> | void

// Registro local de handlers por nome de evento
// (os handlers são registrados na inicialização do processo)
const handlers = new Map<DomainEventName, EventHandler<any>[]>()

// Protege contra múltiplas chamadas a startSubscriber() (ex: hot reload em dev)
let _subscriberStarted = false

// =============================================================================
// Emissão de evento
// Chamado pelos services após persistir no banco
// =============================================================================
async function emit<T extends DomainEventName>(
  event: T,
  payload: DomainEventMap[T],
): Promise<void> {
  const envelope: DomainEventEnvelope<T> = {
    event,
    payload,
    occurredAt: new Date().toISOString(),
  }

  await redis.publish(CHANNEL, JSON.stringify(envelope))
}

// =============================================================================
// Registro de handler
// Chamado uma vez na inicialização para cada handler
// =============================================================================
function on<T extends DomainEventName>(
  event: T,
  handler: EventHandler<T>,
): void {
  const existing = handlers.get(event) ?? []
  handlers.set(event, [...existing, handler])
}

// =============================================================================
// Inicialização do subscriber
// Deve ser chamado uma vez quando o processo inicia
// Escuta o canal Redis e despacha para os handlers registrados
// =============================================================================
async function startSubscriber(): Promise<void> {
  if (_subscriberStarted) {
    console.warn('[EventBus] startSubscriber() called more than once — skipping')
    return
  }
  _subscriberStarted = true

  await redisSub.subscribe(CHANNEL)

  redisSub.on('message', (_channel: string, raw: string) => {
    // Dispatch é fire-and-forget: não bloqueamos o listener do Redis.
    // Erros internos são capturados por handler — não podem subir para cá.
    void dispatchEnvelope(raw)
  })

  console.log('[EventBus] Subscriber started on channel:', CHANNEL)
}

async function dispatchEnvelope(raw: string): Promise<void> {
  let envelope: DomainEventEnvelope
  try {
    envelope = JSON.parse(raw) as DomainEventEnvelope
  } catch {
    console.error('[EventBus] Failed to parse event envelope:', raw)
    return
  }

  const { event, payload } = envelope
  const eventHandlers = handlers.get(event)
  if (!eventHandlers?.length) return

  // Executa todos os handlers em paralelo.
  // Promise.resolve() garante que handlers síncronos (void) também viram Promise,
  // evitando erro de runtime ao chamar .catch() em não-Promise.
  // Falha de um handler não bloqueia os demais.
  await Promise.allSettled(
    eventHandlers.map((handler) =>
      Promise.resolve(handler(payload)).catch((err: unknown) =>
        console.error(`[EventBus] Handler error for "${event}":`, err),
      ),
    ),
  )
}

export const eventBus = { emit, on, startSubscriber }
