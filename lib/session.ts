import { auth } from '@/lib/auth'
import type { UserRole } from '@prisma/client'

export type SessionUser = {
  id: string
  name: string
  email: string
  organizationId: string
  organizationSlug: string
  role: UserRole
}

// Erros tipados para tratamento nos route handlers
export class AuthError extends Error {
  constructor(
    public readonly status: 401 | 403,
    message: string,
  ) {
    super(message)
    this.name = 'AuthError'
  }
}

// Retorna a sessão ou lança 401
// Uso: const session = await requireAuth()
export async function requireAuth(): Promise<SessionUser> {
  const session = await auth()

  if (!session?.user?.id) {
    throw new AuthError(401, 'Unauthorized')
  }

  return session.user as SessionUser
}

// Retorna a sessão ou lança 403 se o role não for suficiente
// Uso: const session = await requireRole('ADMIN')
export async function requireRole(requiredRole: UserRole): Promise<SessionUser> {
  const session = await requireAuth()

  const hierarchy: Record<UserRole, number> = {
    ADMIN: 3,
    MANAGER: 2,
    AGENT: 1,
  }

  if (hierarchy[session.role] < hierarchy[requiredRole]) {
    throw new AuthError(403, 'Forbidden: insufficient permissions')
  }

  return session
}

// Helper para converter AuthError em Response — usar nos route handlers
// Uso: catch (err) { return handleAuthError(err) }
export function handleAuthError(err: unknown): Response {
  if (err instanceof AuthError) {
    return Response.json({ error: err.message }, { status: err.status })
  }
  throw err // relança erros não esperados
}
