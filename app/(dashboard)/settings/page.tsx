import { Settings } from 'lucide-react'

export default function SettingsPage() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center px-6">
      <div className="w-12 h-12 rounded-xl bg-neutral-100 flex items-center justify-center mb-4">
        <Settings size={20} className="text-neutral-400" strokeWidth={1.5} />
      </div>
      <p className="text-sm font-medium text-neutral-700">Configurações em breve</p>
      <p className="text-xs text-neutral-400 mt-1 max-w-xs">
        Gerencie sua organização, integrações e preferências
      </p>
    </div>
  )
}
