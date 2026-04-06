import { PrismaClient } from '@prisma/client'

// Singleton para evitar múltiplas instâncias em desenvolvimento (hot reload)
// Em produção, o módulo é carregado uma única vez — globalThis não é necessário,
// mas não faz mal e mantém o padrão consistente nos dois ambientes.

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development'
      ? ['query', 'error', 'warn']
      : ['error'],
  })

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}
