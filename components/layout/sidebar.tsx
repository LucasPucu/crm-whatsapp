import { MessageSquare, Users, Kanban, CheckSquare, Settings } from 'lucide-react'
import { NavItem } from './nav-item'

const NAV_ITEMS = [
  { href: '/inbox',    icon: MessageSquare, label: 'Inbox'     },
  { href: '/contacts', icon: Users,         label: 'Contatos'  },
  { href: '/pipeline', icon: Kanban,        label: 'Pipeline'  },
  { href: '/tasks',    icon: CheckSquare,   label: 'Tarefas'   },
] as const

export function Sidebar() {
  return (
    <aside className="w-56 shrink-0 h-screen sticky top-0 flex flex-col border-r border-neutral-200 bg-white">
      {/* Logo */}
      <div className="h-14 flex items-center px-4 border-b border-neutral-200">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-neutral-900 flex items-center justify-center">
            <span className="text-white text-xs font-semibold">C</span>
          </div>
          <span className="text-sm font-semibold text-neutral-900">CRM</span>
        </div>
      </div>

      {/* Navegação principal */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => (
          <NavItem key={item.href} {...item} />
        ))}
      </nav>

      {/* Settings — fixado no rodapé */}
      <div className="px-3 pb-4 border-t border-neutral-200 pt-3">
        <NavItem href="/settings" icon={Settings} label="Configurações" />
      </div>
    </aside>
  )
}
