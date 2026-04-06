import { auth } from '@/lib/auth'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Rotas que não requerem autenticação
const PUBLIC_PATHS = [
  '/login',
  '/register',
  '/setup',             // Setup inicial — protegido por SETUP_SECRET no handler
  '/api/auth',          // NextAuth routes
  '/api/webhooks',      // Webhooks externos (validação própria dentro da rota)
  '/api/setup',         // Setup inicial — protegido por SETUP_SECRET no handler
]

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((path) => pathname.startsWith(path))
}

export default auth((request: NextRequest & { auth: any }) => {
  const { pathname } = request.nextUrl
  const session = request.auth

  // Permite rotas públicas sem verificação
  if (isPublicPath(pathname)) {
    // Usuário já autenticado tentando acessar login ou setup: vai para inbox
    if (session && (pathname === '/login' || pathname.startsWith('/setup'))) {
      return NextResponse.redirect(new URL('/inbox', request.url))
    }
    return NextResponse.next()
  }

  // Sem sessão: redireciona para login
  if (!session) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('callbackUrl', pathname)
    return NextResponse.redirect(loginUrl)
  }

  // Rota raiz: redireciona para inbox
  if (pathname === '/') {
    return NextResponse.redirect(new URL('/inbox', request.url))
  }

  return NextResponse.next()
})

// Aplica o middleware em todas as rotas exceto arquivos estáticos
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icons|images).*)',
  ],
}
