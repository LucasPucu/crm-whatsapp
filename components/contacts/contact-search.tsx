'use client'

import { useRouter, usePathname } from 'next/navigation'
import { useTransition } from 'react'
import { Search } from 'lucide-react'

type Props = {
  defaultValue?: string
}

export function ContactSearch({ defaultValue = '' }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const [isPending, startTransition] = useTransition()

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value.trim()
    const params = new URLSearchParams()
    if (value) params.set('search', value)

    startTransition(() => {
      router.replace(`${pathname}?${params.toString()}`)
    })
  }

  return (
    <div className="relative">
      <Search
        size={14}
        className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
      />
      <input
        type="search"
        defaultValue={defaultValue}
        onChange={handleChange}
        placeholder="Buscar por nome, telefone ou empresa…"
        className="w-full pl-8 pr-3 py-2 text-sm rounded-lg border border-neutral-200 bg-white
                   text-neutral-900 placeholder-neutral-400
                   focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:border-transparent
                   disabled:opacity-50 transition-colors"
        disabled={isPending}
      />
    </div>
  )
}
