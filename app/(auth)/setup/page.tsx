'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'

// =============================================================================
// Página de setup inicial do CRM
//
// Acessível em /setup apenas quando:
// - SETUP_SECRET está definido no ambiente
// - Nenhuma organização existe ainda
//
// Após o setup, redireciona para /login para que o admin entre normalmente.
// =============================================================================

type FieldErrors = Partial<Record<string, string[]>>

type FormState = {
  organizationName: string
  adminName:        string
  adminEmail:       string
  adminPassword:    string
  setupSecret:      string
  waPhoneNumberId:  string
  waAccessToken:    string
  waBusinessId:     string
}

const INITIAL_STATE: FormState = {
  organizationName: '',
  adminName:        '',
  adminEmail:       '',
  adminPassword:    '',
  setupSecret:      '',
  waPhoneNumberId:  '',
  waAccessToken:    '',
  waBusinessId:     '',
}

export default function SetupPage() {
  const router = useRouter()

  const [form, setForm]               = useState<FormState>(INITIAL_STATE)
  const [showPassword, setShowPassword] = useState(false)
  const [showSecret, setShowSecret]   = useState(false)
  const [loading, setLoading]         = useState(false)
  const [error, setError]             = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [done, setDone]               = useState(false)

  function set(field: keyof FormState) {
    return (e: React.ChangeEvent<HTMLInputElement>) => {
      setForm((prev) => ({ ...prev, [field]: e.target.value }))
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }))
    }
  }

  function fieldError(field: string): string | undefined {
    return fieldErrors[field]?.[0]
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setFieldErrors({})
    setLoading(true)

    try {
      const res = await fetch('/api/setup', {
        method:  'POST',
        headers: {
          'Content-Type':   'application/json',
          'x-setup-secret': form.setupSecret,
        },
        body: JSON.stringify({
          organizationName: form.organizationName,
          adminName:        form.adminName,
          adminEmail:       form.adminEmail,
          adminPassword:    form.adminPassword,
          waPhoneNumberId:  form.waPhoneNumberId || undefined,
          waAccessToken:    form.waAccessToken   || undefined,
          waBusinessId:     form.waBusinessId    || undefined,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        if (res.status === 400 && data.details) {
          setFieldErrors(data.details as FieldErrors)
        } else {
          setError(data.error ?? 'Erro inesperado. Tente novamente.')
        }
        return
      }

      setDone(true)
      // Redireciona para login após 2s para o usuário ver o feedback
      setTimeout(() => router.push('/login'), 2000)
    } catch {
      setError('Falha de conexão. Verifique sua rede e tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <div className="w-full max-w-sm text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-emerald-500 mb-4">
          <span className="text-white text-lg">✓</span>
        </div>
        <h2 className="text-lg font-semibold text-neutral-900 mb-1">CRM configurado</h2>
        <p className="text-sm text-neutral-500">Redirecionando para o login…</p>
      </div>
    )
  }

  return (
    <div className="w-full max-w-md">
      {/* Header */}
      <div className="mb-8 text-center">
        <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-neutral-900 mb-4">
          <span className="text-white text-sm font-semibold">C</span>
        </div>
        <h1 className="text-xl font-semibold text-neutral-900">Configuração inicial</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Configure o CRM pela primeira vez
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-neutral-200 p-8 shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-5">

          {/* Token de setup */}
          <div>
            <label htmlFor="setupSecret" className="block text-sm font-medium text-neutral-700 mb-1.5">
              Token de setup <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                id="setupSecret"
                type={showSecret ? 'text' : 'password'}
                required
                value={form.setupSecret}
                onChange={set('setupSecret')}
                placeholder="Valor de SETUP_SECRET"
                className={inputClass(!!fieldError('setupSecret'))}
              />
              <button
                type="button"
                onClick={() => setShowSecret((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
                tabIndex={-1}
              >
                {showSecret ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            <p className="text-xs text-neutral-400 mt-1">
              Definido na variável de ambiente <code className="font-mono">SETUP_SECRET</code>
            </p>
          </div>

          <Divider label="Organização" />

          {/* Nome da organização */}
          <Field
            id="organizationName"
            label="Nome da organização"
            required
            type="text"
            value={form.organizationName}
            onChange={set('organizationName')}
            placeholder="Acme Corp"
            error={fieldError('organizationName')}
          />

          <Divider label="Administrador" />

          {/* Nome do admin */}
          <Field
            id="adminName"
            label="Nome completo"
            required
            type="text"
            value={form.adminName}
            onChange={set('adminName')}
            placeholder="João Silva"
            error={fieldError('adminName')}
          />

          {/* Email */}
          <Field
            id="adminEmail"
            label="Email"
            required
            type="email"
            value={form.adminEmail}
            onChange={set('adminEmail')}
            placeholder="admin@empresa.com"
            error={fieldError('adminEmail')}
            autoComplete="email"
          />

          {/* Senha */}
          <div>
            <label htmlFor="adminPassword" className="block text-sm font-medium text-neutral-700 mb-1.5">
              Senha <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                id="adminPassword"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={form.adminPassword}
                onChange={set('adminPassword')}
                placeholder="Mínimo 8 caracteres"
                className={inputClass(!!fieldError('adminPassword'))}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            {fieldError('adminPassword') && (
              <p className="text-xs text-red-600 mt-1">{fieldError('adminPassword')}</p>
            )}
          </div>

          <Divider label="WhatsApp (opcional)" />

          <p className="text-xs text-neutral-400 -mt-2">
            Pode ser configurado depois via banco de dados. Necessário para envio e recebimento de mensagens.
          </p>

          {/* Phone Number ID */}
          <Field
            id="waPhoneNumberId"
            label="Phone Number ID"
            type="text"
            value={form.waPhoneNumberId}
            onChange={set('waPhoneNumberId')}
            placeholder="Ex: 123456789012345"
            error={fieldError('waPhoneNumberId')}
          />

          {/* Access Token */}
          <Field
            id="waAccessToken"
            label="Access Token"
            type="text"
            value={form.waAccessToken}
            onChange={set('waAccessToken')}
            placeholder="EAAxxxxx..."
            error={fieldError('waAccessToken')}
          />

          {/* Business Account ID */}
          <Field
            id="waBusinessId"
            label="Business Account ID"
            type="text"
            value={form.waBusinessId}
            onChange={set('waBusinessId')}
            placeholder="Ex: 987654321098765"
            error={fieldError('waBusinessId')}
          />

          {/* Erro global */}
          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 text-sm font-medium text-white bg-neutral-900
                       rounded-lg hover:bg-neutral-800 active:bg-neutral-950
                       disabled:opacity-50 disabled:cursor-not-allowed
                       transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2
                       focus:ring-neutral-900"
          >
            {loading ? 'Configurando…' : 'Configurar CRM'}
          </button>
        </form>
      </div>
    </div>
  )
}

// =============================================================================
// Componentes auxiliares de UI (escopo do arquivo — não exportados)
// =============================================================================

function inputClass(hasError: boolean): string {
  return [
    'w-full px-3 py-2 text-sm rounded-lg border bg-white text-neutral-900',
    'placeholder-neutral-400 transition-colors',
    'focus:outline-none focus:ring-2 focus:border-transparent',
    hasError
      ? 'border-red-300 focus:ring-red-400'
      : 'border-neutral-300 focus:ring-neutral-900',
  ].join(' ')
}

type FieldProps = {
  id:           string
  label:        string
  type:         string
  value:        string
  onChange:     React.ChangeEventHandler<HTMLInputElement>
  placeholder?: string
  required?:    boolean
  error?:       string
  autoComplete?: string
}

function Field({ id, label, type, value, onChange, placeholder, required, error, autoComplete }: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-neutral-700 mb-1.5">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <input
        id={id}
        type={type}
        required={required}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={inputClass(!!error)}
      />
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  )
}

function Divider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 pt-1">
      <div className="flex-1 h-px bg-neutral-100" />
      <span className="text-xs font-medium text-neutral-400 uppercase tracking-wide">{label}</span>
      <div className="flex-1 h-px bg-neutral-100" />
    </div>
  )
}
