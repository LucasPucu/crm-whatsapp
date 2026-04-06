import NextAuth from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import type { UserRole } from '@prisma/client'

// Schema de validação do login
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
})

export const { handlers, signIn, signOut, auth } = NextAuth({
  session: { strategy: 'jwt' },

  pages: {
    signIn: '/login',
    error: '/login',
  },

  providers: [
    Credentials({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials)
        if (!parsed.success) return null

        const { email, password } = parsed.data

        const user = await prisma.user.findFirst({
          where: {
            email,
            status: 'ACTIVE',
          },
          include: {
            organization: {
              select: { id: true, name: true, slug: true },
            },
          },
        })

        if (!user) return null

        const passwordValid = await bcrypt.compare(password, user.passwordHash)
        if (!passwordValid) return null

        // O objeto retornado aqui vai para o callback jwt abaixo
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.avatarUrl,
          organizationId: user.organizationId,
          organizationSlug: user.organization.slug,
          role: user.role,
        }
      },
    }),
  ],

  callbacks: {
    // Persiste dados extras no JWT
    async jwt({ token, user }) {
      if (user) {
        token.userId = user.id
        token.organizationId = (user as any).organizationId
        token.organizationSlug = (user as any).organizationSlug
        token.role = (user as any).role as UserRole
      }
      return token
    },

    // Expõe dados do JWT para o cliente via useSession()
    async session({ session, token }) {
      session.user.id = token.userId as string
      session.user.organizationId = token.organizationId as string
      session.user.organizationSlug = token.organizationSlug as string
      session.user.role = token.role as UserRole
      return session
    },
  },
})

// Extensão dos tipos do NextAuth para incluir campos customizados
declare module 'next-auth' {
  interface Session {
    user: {
      id: string
      name: string
      email: string
      image?: string | null
      organizationId: string
      organizationSlug: string
      role: UserRole
    }
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    userId: string
    organizationId: string
    organizationSlug: string
    role: UserRole
  }
}
