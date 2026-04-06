# CRM WhatsApp

CRM web multiusuário com integração ao WhatsApp Cloud API (Meta).

## Stack

- **Frontend**: Next.js 15 (App Router) · React 19 · Tailwind · shadcn/ui
- **Backend**: Next.js API Routes · TypeScript
- **Banco**: PostgreSQL · Prisma
- **Cache / Filas**: Redis · BullMQ
- **Auth**: NextAuth v5 (JWT)
- **Tempo real**: Socket.io
- **Integração**: WhatsApp Cloud API (Meta)

---

## Pré-requisitos

- Node.js 20+
- PostgreSQL 15+
- Redis 7+

---

## Setup inicial

```bash
# 1. Instalar dependências
npm install

# 2. Copiar variáveis de ambiente
cp .env.example .env.local

# 3. Editar .env.local com suas credenciais
#    (DATABASE_URL, REDIS_URL, AUTH_SECRET são obrigatórios para rodar)

# 4. Criar o banco e rodar migrations
npm run db:migrate

# 5. Gerar o Prisma Client
npm run db:generate

# 6. Popular com dados de desenvolvimento
npm run db:seed

# 7. Iniciar o servidor
npm run dev
```

Acesso padrão após seed: `admin@acme.com` / `password123`

---

## Scripts disponíveis

| Script | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm run db:migrate` | Cria/atualiza migrations em dev |
| `npm run db:migrate:prod` | Aplica migrations em produção |
| `npm run db:seed` | Popula banco com dados de teste |
| `npm run db:studio` | Abre Prisma Studio no browser |
| `npm run db:reset` | Reseta o banco (dev only) |
| `npm run workers:start` | Inicia workers BullMQ separadamente |
| `npm run type-check` | Verifica TypeScript sem compilar |

---

## Estrutura de pastas

```
app/            → Next.js App Router (páginas + API routes)
components/     → Componentes React
services/       → Lógica de domínio (sem HTTP, sem UI)
lib/            → Infraestrutura: Prisma, Redis, Auth, Events, Queues
hooks/          → React hooks (frontend)
stores/         → Estado global (Zustand)
types/          → Types TypeScript compartilhados
prisma/         → Schema, migrations, seed
```

---

## Variáveis de ambiente obrigatórias

| Variável | Descrição |
|---|---|
| `DATABASE_URL` | Connection string PostgreSQL |
| `REDIS_URL` | Connection string Redis |
| `AUTH_SECRET` | Secret do NextAuth (gere com `openssl rand -base64 32`) |
| `WHATSAPP_ACCESS_TOKEN` | Token de acesso da API Meta |
| `WHATSAPP_PHONE_NUMBER_ID` | ID do número na Meta |
| `WHATSAPP_APP_SECRET` | Para validação HMAC dos webhooks |
| `WHATSAPP_WEBHOOK_VERIFY_TOKEN` | Token de verificação do webhook |

---

## Arquitetura de eventos

O sistema usa um Event Bus baseado em Redis Pub/Sub para desacoplar ações de side effects:

```
Service emite evento → Redis Pub/Sub → Handlers executam em paralelo
                                     ↳ WebSocket broadcast
                                     ↳ Audit log
                                     ↳ Notificações
```

## Multi-tenant

Toda query ao banco **deve** incluir `organizationId` — nunca confie em dados do body da request. Sempre leia o `organizationId` do JWT da sessão.

---

## Configuração do Webhook WhatsApp

1. Configure a URL do webhook no Meta for Developers:
   `https://seu-dominio.com/api/webhooks/whatsapp`
2. Use o `WHATSAPP_WEBHOOK_VERIFY_TOKEN` definido no `.env.local`
3. Assine os eventos: `messages`, `message_deliveries`, `message_reads`
