'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { clsx } from 'clsx'
import type { LucideIcon } from 'lucide-react'

type NavItemProps = {
  href: string
  icon: LucideIcon
  label: string
  // exact: true → ativo apenas em /inbox, não em /inbox/123
  exact?: boolean
}

export function NavItem({ href, icon: Icon, label, exact = false }: NavItemProps) {
  const pathname = usePathname()
  const isActive = exact ? pathname === href : pathname.startsWith(href)

  return (
    <Link
      href={href}
      className={clsx(
        'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
        isActive
          ? 'bg-neutral-900 text-white'
          : 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100',
      )}
    >
      <Icon size={16} strokeWidth={1.75} />
      <span>{label}</span>
    </Link>
  )
}
