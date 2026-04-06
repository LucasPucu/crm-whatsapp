import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { Sidebar } from '@/components/layout/sidebar'
import { Header } from '@/components/layout/header'
import { RealtimeProvider } from '@/components/providers/realtime-provider'

// Segunda linha de defesa após o middleware.
// O middleware protege a rota na borda (Edge Runtime).
// Este redirect protege no servidor, cobrindo casos onde o middleware não alcança
// (ex: chamadas diretas a Server Components, testes, etc).
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()

  if (!session?.user) {
    redirect('/login')
  }

  return (
    <div className="flex h-screen overflow-hidden bg-neutral-50">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header />

        <main className="flex-1 overflow-y-auto">
          {/* RealtimeProvider é Client Component — mantém a conexão Socket.io
              ativa para toda a área do dashboard */}
          <RealtimeProvider>
            {children}
          </RealtimeProvider>
        </main>
      </div>
    </div>
  )
}
