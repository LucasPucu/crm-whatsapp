import { ZodError } from 'zod'
import { AuthError } from '@/lib/session'

// =============================================================================
// Utilitários compartilhados para route handlers
// =============================================================================

// Resposta de erro padronizada
type ErrorResponse = { error: string; details?: unknown }

function errorResponse(message: string, status: number, details?: unknown): Response {
  const body: ErrorResponse = { error: message }
  if (details !== undefined) body.details = details
  return Response.json(body, { status })
}

// Wrapper que captura erros conhecidos e os converte em respostas HTTP adequadas.
// Uso:
//   export const GET = handler(async (req) => { ... return Response.json(data) })
//
// Erros tratados:
//   AuthError 401/403  → status correspondente
//   ZodError           → 400 com detalhe dos campos inválidos
//   Error "not found"  → 404
//   Outros             → 500 (sem vazar detalhes em produção)
export function handler(
  fn: (request: Request, context?: unknown) => Promise<Response>,
): (request: Request, context?: unknown) => Promise<Response> {
  return async (request, context) => {
    try {
      return await fn(request, context)
    } catch (err) {
      if (err instanceof AuthError) {
        return errorResponse(err.message, err.status)
      }

      if (err instanceof ZodError) {
        return errorResponse('Validation error', 400, err.flatten().fieldErrors)
      }

      if (err instanceof Error) {
        // Erros de domínio com mensagem "not found" → 404
        if (err.message.toLowerCase().includes('not found')) {
          return errorResponse(err.message, 404)
        }

        // Qualquer outro erro conhecido → 500, sem vazar stack em produção
        if (process.env.NODE_ENV !== 'production') {
          return errorResponse(err.message, 500)
        }
      }

      console.error('[API] Unhandled error:', err)
      return errorResponse('Internal server error', 500)
    }
  }
}
