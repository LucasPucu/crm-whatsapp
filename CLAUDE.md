# CLAUDE.md — Guia para o Assistente de IA

Este arquivo orienta o comportamento do assistente ao trabalhar neste repositório.

---

## Sobre o Projeto

CRM web multiusuário com integração ao WhatsApp Cloud API (Meta).
Stack: Next.js 15 (App Router) · TypeScript · PostgreSQL · Prisma · Redis · BullMQ · NextAuth v5 · Socket.io · Tailwind · shadcn/ui.

---

## Regras de Arquitetura

### Separação de camadas (obrigatório)

| Camada | Responsabilidade | O que não pode ter |
|---|---|---|
| `app/api/` | Recebe HTTP, valida input (Zod), chama service, retorna JSON | Lógica de banco diretamente |
| `services/` | Lógica de domínio, operações no banco via Prisma | Nada de Request/Response HTTP |
| `lib/` | Infraestrutura: clientes, auth, eventos, filas | Lógica de negócio |
| `components/` | UI React pura | Chamadas diretas a `services/` |
| `hooks/` | React hooks frontend | Código Node.js / servidor |

Nunca importe `services/` dentro de `components/`. Componentes chamam APIs via fetch.

### Multi-tenant (crítico)

- `organizationId` deve vir **sempre do JWT da sessão**, nunca do body da request
- Toda query Prisma em entidade de negócio deve incluir `where: { organizationId }`
- Nunca confiar em `organizationId` fornecido pelo cliente

### Autenticação

- Usar `requireAuth()` de `lib/session.ts` em todo route handler protegido
- Usar `requireRole('ADMIN')` para rotas administrativas
- Tratar `AuthError` com `handleAuthError(err)` no catch

### Padrão de route handler

```typescript
export async function GET(request: Request) {
  try {
    const session = await requireAuth()
    // validar input com Zod
    // chamar service com session.organizationId
    return Response.json(result)
  } catch (err) {
    return handleAuthError(err)
  }
}
```

---

## Convenções de Código

- **TypeScript strict** — sem `any` explícito, sem `as unknown as X` desnecessário
- **Zod** para validação de todo input externo (body, params, query)
- **Nomes claros** — sem abreviações. `conversationId` não `convId`
- **Services exportam objetos** com métodos nomeados, não classes
- **Eventos de domínio** em `lib/events/types.ts` — nunca strings hardcoded fora dali
- **Erros HTTP**: 400 input inválido, 401 sem auth, 403 sem permissão, 404 não encontrado

## Nomenclatura de arquivos

```
kebab-case para arquivos:     contact.service.ts, use-socket.ts
PascalCase para componentes:  ConversationList.tsx → mas arquivo: conversation-list.tsx
```

---

## Banco de Dados

- Schema em `prisma/schema.prisma` — não modificar sem migration
- Rodar `npm run db:generate` após qualquer mudança no schema
- Seed em `prisma/seed.ts` — deve ser idempotente (usar `upsert`)
- Nunca fazer queries raw a não ser para otimizações críticas documentadas

---

## Sistema de Eventos

Emitir eventos via `eventBus.emit()` **depois** de persistir no banco:

```typescript
await prisma.message.create({ data: ... })
await eventBus.emit('message.received', { organizationId, messageId, conversationId })
```

Handlers em `lib/events/handlers/` — um arquivo por handler, responsabilidade única.

---

## WhatsApp / Webhooks

- Webhook em `/api/webhooks/whatsapp` valida HMAC **antes** de qualquer processamento
- Responder 200 **imediatamente** e processar via fila BullMQ
- `whatsappId` (wamid) é o identificador único da mensagem na Meta — usar para deduplicação

---

## O que NÃO fazer

- Não usar `fetch` dentro de `services/` — services não fazem HTTP para si mesmos
- Não expor `passwordHash` em nenhum retorno de API
- Não criar migrations manualmente — sempre via `prisma migrate dev`
- Não commitar `.env.local`
- Não adicionar lógica de negócio em `middleware.ts` — apenas autenticação e redirecionamento
- Não usar `console.log` em produção — usar o logger quando implementado
