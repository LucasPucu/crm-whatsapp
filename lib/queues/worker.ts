// =============================================================================
// worker.ts — Ponto de entrada dos workers BullMQ
//
// Executar com: npm run workers:start
// (ou: tsx lib/queues/worker.ts)
//
// Em produção pode rodar como processo separado do Next.js, o que permite
// escalar workers independentemente do servidor web.
// =============================================================================

import { eventBus } from '@/lib/events/bus'
import { registerAuditHandler } from '@/lib/events/handlers/audit.handler'
import { registerNotificationHandler } from '@/lib/events/handlers/notification.handler'
// registerWebSocketHandler NÃO é registrado aqui: o worker não tem instância
// do Socket.io e nunca terá. O broadcast pertence exclusivamente ao server.ts.
import { createInboundWorker } from './whatsapp-inbound.queue'
import { createOutboundWorker } from './whatsapp-outbound.queue'

async function main(): Promise<void> {
  console.log('🚀 Starting CRM workers...')

  // 1. Inicializa o subscriber do Event Bus
  await eventBus.startSubscriber()

  // 2. Registra handlers de eventos pertinentes ao processo worker
  registerAuditHandler()
  registerNotificationHandler()

  // 3. Inicia os workers de fila
  const inboundWorker = createInboundWorker()
  const outboundWorker = createOutboundWorker()

  console.log('✅ Workers running:')
  console.log('   - whatsapp-inbound  (concurrency: 5)')
  console.log('   - whatsapp-outbound (concurrency: 10)')
  console.log('   - EventBus subscriber active')

  // Graceful shutdown: espera jobs ativos terminarem antes de fechar
  async function shutdown(signal: string): Promise<void> {
    console.log(`\n[Worker] Received ${signal}, shutting down gracefully...`)
    await Promise.all([
      inboundWorker.close(),
      outboundWorker.close(),
    ])
    console.log('[Worker] All workers closed.')
    process.exit(0)
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT',  () => shutdown('SIGINT'))
}

main().catch((err) => {
  console.error('❌ Worker startup failed:', err)
  process.exit(1)
})
