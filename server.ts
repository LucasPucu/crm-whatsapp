/**
 * Servidor customizado Next.js com Socket.io integrado.
 *
 * Por que servidor customizado e não um route handler?
 * O App Router não expõe o objeto `socket` da resposta HTTP, impossibilitando
 * a técnica de res.socket.server.io usada no Pages Router.
 * O Socket.io precisa se anexar ao mesmo http.Server que o Next.js usa,
 * e isso só é possível inicializando o Next.js programaticamente aqui.
 *
 * Uso:
 *   Desenvolvimento:  npm run dev:server
 *   Produção:         npm run start:server
 */

import { createServer } from 'http'
import { parse } from 'url'
import next from 'next'
import { Server as SocketIOServer } from 'socket.io'
import { decode } from 'next-auth/jwt'
import { parse as parseCookies } from 'cookie'

import { eventBus } from './lib/events/bus'
import { setSocketServer, registerWebSocketHandler } from './lib/events/handlers/websocket.handler'

const dev  = process.env.NODE_ENV !== 'production'
const port = parseInt(process.env.PORT ?? '3000', 10)

async function main() {
  const app    = next({ dev })
  const handle = app.getRequestHandler()

  await app.prepare()

  const httpServer = createServer((req, res) => {
    const parsedUrl = parse(req.url ?? '/', true)
    void handle(req, res, parsedUrl)
  })

  // ─── Socket.io ──────────────────────────────────────────────────────────────
  const io = new SocketIOServer(httpServer, {
    path: '/api/socket',
    // CORS: em produção, restringir ao domínio do app
    cors: dev
      ? { origin: '*', methods: ['GET', 'POST'] }
      : { origin: process.env.NEXT_PUBLIC_APP_URL, methods: ['GET', 'POST'] },
    // Evita conflito com rotas Next.js — Socket.io usa /api/socket/*
    serveClient: false,
  })

  // Middleware de autenticação: lê o cookie de sessão do NextAuth diretamente
  // do handshake HTTP. O navegador envia cookies automaticamente no upgrade
  // para WebSocket — não há necessidade de expor o JWT bruto via endpoint.
  io.use(async (socket, next) => {
    try {
      const cookieHeader = socket.handshake.headers.cookie ?? ''
      const cookies      = parseCookies(cookieHeader)

      // NextAuth v5 usa nomes de cookie diferentes por ambiente
      const cookieName = process.env.NODE_ENV === 'production'
        ? '__Secure-authjs.session-token'
        : 'authjs.session-token'

      const rawToken = cookies[cookieName]

      if (!rawToken) {
        return next(new Error('AUTH_REQUIRED'))
      }

      // decode() valida a assinatura HMAC do JWT e retorna o payload
      const claims = await decode({
        token:  rawToken,
        secret: process.env.AUTH_SECRET!,
        salt:   cookieName,
      })

      if (!claims?.userId || !claims?.organizationId) {
        return next(new Error('AUTH_INVALID'))
      }

      socket.data.userId         = claims.userId as string
      socket.data.organizationId = claims.organizationId as string
      next()
    } catch (err) {
      console.error('[Socket.io] Auth middleware error:', err)
      next(new Error('AUTH_ERROR'))
    }
  })

  io.on('connection', (socket) => {
    const { userId, organizationId } = socket.data as {
      userId: string
      organizationId: string
    }

    // Entra nas rooms de organização e usuário
    void socket.join(`org:${organizationId}`)
    void socket.join(`user:${userId}`)

    socket.on('disconnect', (reason) => {
      console.log(`[Socket.io] Disconnected: ${userId} (${reason})`)
    })
  })

  // ─── Event handlers ─────────────────────────────────────────────────────────
  // Injeta a instância do Socket.io no websocket.handler e registra os handlers
  // Apenas o websocket.handler pertence ao processo do servidor —
  // ele precisa da instância do Socket.io para fazer broadcast.
  // O notification.handler e o audit.handler rodam exclusivamente no worker.ts,
  // que tem seu próprio subscriber do Redis. Registrar aqui causaria
  // processamento duplo de cada evento.
  setSocketServer(io)
  registerWebSocketHandler()

  // Inicia o subscriber do Redis para despachar eventos para os handlers
  await eventBus.startSubscriber()

  // ─── HTTP ───────────────────────────────────────────────────────────────────
  httpServer.listen(port, () => {
    console.log(`[Server] Ready on http://localhost:${port}`)
  })
}

main().catch((err) => {
  console.error('[Server] Fatal error:', err)
  process.exit(1)
})
