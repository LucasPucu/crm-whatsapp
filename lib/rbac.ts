import type { UserRole } from '@prisma/client'

// Matriz de permissões por role
// Formato: 'recurso.ação' ou 'recurso.*' para todas as ações
// '*' concede acesso irrestrito
const PERMISSIONS: Record<UserRole, string[]> = {
  ADMIN: ['*'],

  MANAGER: [
    'contacts.*',
    'deals.*',
    'tasks.*',
    'notes.*',
    'pipelines.*',
    'conversations.*',
    'users.read',
    'tags.*',
  ],

  AGENT: [
    'contacts.read',
    'contacts.create',
    'conversations.*',
    'messages.*',
    'tasks.read',
    'tasks.create',
    'tasks.update.own',   // Apenas tarefas que criou ou são atribuídas a si
    'notes.create',
    'notes.read',
    'deals.read',
  ],
}

// Verifica se um role tem permissão para uma ação
// Exemplos de uso:
//   can('AGENT', 'conversations.read')  → true
//   can('AGENT', 'pipelines.delete')    → false
//   can('ADMIN', 'anything')            → true
export function can(role: UserRole, action: string): boolean {
  const perms = PERMISSIONS[role]

  // ADMIN tem acesso irrestrito
  if (perms.includes('*')) return true

  // Verifica permissão exata
  if (perms.includes(action)) return true

  // Verifica wildcard do recurso (ex: 'contacts.*' cobre 'contacts.delete')
  const [resource] = action.split('.')
  if (perms.includes(`${resource}.*`)) return true

  return false
}

// Lança erro 403 se o role não tiver a permissão
// Para uso direto nos route handlers como guard
export function assertCan(role: UserRole, action: string): void {
  if (!can(role, action)) {
    throw new Error(`Forbidden: role "${role}" cannot perform "${action}"`)
  }
}

// Hierarquia numérica para comparação de roles
// Útil para verificar "role mínimo necessário"
export const ROLE_LEVEL: Record<UserRole, number> = {
  AGENT: 1,
  MANAGER: 2,
  ADMIN: 3,
}

export function hasMinRole(userRole: UserRole, minRole: UserRole): boolean {
  return ROLE_LEVEL[userRole] >= ROLE_LEVEL[minRole]
}
