import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'

// not-found.tsx dentro do grupo (dashboard) garante que erros 404
// gerados por notFound() nas rotas autenticadas (contacts, pipeline, inbox)
// renderizem dentro do layout com sidebar + header, sem redirecionar para login.
export default function DashboardNotFound() {
  return (
    <div className="flex flex-col items-center justify-center h-full px-6 py-24 text-center">
      <p className="text-5xl font-semibold text-neutral-200 mb-4">404</p>
      <p className="text-base font-medium text-neutral-700 mb-1">Página não encontrada</p>
      <p className="text-sm text-neutral-400 mb-8">
        O recurso que você procura não existe ou foi removido.
      </p>
      <Link
        href="/inbox"
        className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900 border border-neutral-200 hover:border-neutral-300 rounded-lg px-4 py-2 transition-colors"
      >
        <ChevronLeft size={14} />
        Voltar ao início
      </Link>
    </div>
  )
}
