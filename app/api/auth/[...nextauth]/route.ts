import { handlers } from '@/lib/auth'

// Expõe os handlers GET e POST do NextAuth v5.
// GET  → verificação de sessão, callback OAuth (não usado aqui)
// POST → sign in, sign out
export const { GET, POST } = handlers
