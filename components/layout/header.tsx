import { auth, signOut } from '@/lib/auth'
import { LogOut } from 'lucide-react'

// Server Component — lê a sessão no servidor, sem useSession() no cliente
export async function Header() {
  const session = await auth()
  const user = session?.user

  return (
    <header className="h-14 shrink-0 flex items-center justify-between px-6 border-b border-neutral-200 bg-white">
      {/* Espaço reservado para título dinâmico da página — preenchido por cada layout filho */}
      <div id="page-title" />

      {/* Usuário + logout */}
      {user && (
        <div className="flex items-center gap-4">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-medium text-neutral-900 leading-none">{user.name}</p>
            <p className="text-xs text-neutral-500 mt-0.5">{user.organizationSlug}</p>
          </div>

          {/* Avatar */}
          <div className="w-8 h-8 rounded-full bg-neutral-900 flex items-center justify-center shrink-0">
            <span className="text-white text-xs font-medium">
              {user.name?.charAt(0).toUpperCase()}
            </span>
          </div>

          {/* Logout via Server Action — sem necessidade de Client Component */}
          <form
            action={async () => {
              'use server'
              await signOut({ redirectTo: '/login' })
            }}
          >
            <button
              type="submit"
              title="Sair"
              className="p-1.5 text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100
                         rounded-lg transition-colors"
            >
              <LogOut size={16} strokeWidth={1.75} />
            </button>
          </form>
        </div>
      )}
    </header>
  )
}
