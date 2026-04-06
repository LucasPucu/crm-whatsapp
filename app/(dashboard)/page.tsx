import { redirect } from 'next/navigation'

// Redireciona a raiz do dashboard para o inbox.
// Definido aqui para cobrir a rota / dentro do grupo (dashboard).
export default function DashboardRootPage() {
  redirect('/inbox')
}
