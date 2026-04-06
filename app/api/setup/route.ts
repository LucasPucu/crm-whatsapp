import { z } from 'zod'
import { setupService } from '@/services/setup.service'

// =============================================================================
// POST /api/setup
//
// Configura o CRM pela primeira vez — cria organização, admin e pipeline padrão.
//
// SEGURANÇA:
// 1. Bloqueado se já existir qualquer organização (idempotência de sistema)
// 2. Requer header x-setup-secret com valor igual a SETUP_SECRET do ambiente
// 3. Rota pública no middleware — não usa requireAuth() pois não existe usuário ainda
// =============================================================================

const setupSchema = z.object({
  organizationName: z.string().min(2).max(100).trim(),
  adminName:        z.string().min(2).max(100).trim(),
  adminEmail:       z.string().email().toLowerCase().trim(),
  adminPassword:    z.string().min(8).max(100),
  waPhoneNumberId:  z.string().trim().optional(),
  waAccessToken:    z.string().trim().optional(),
  waBusinessId:     z.string().trim().optional(),
})

export async function POST(request: Request): Promise<Response> {
  // 1. Verifica se SETUP_SECRET está configurado
  const setupSecret = process.env.SETUP_SECRET
  if (!setupSecret) {
    console.error('[Setup] SETUP_SECRET environment variable is not set')
    return Response.json(
      { error: 'Setup não está habilitado neste ambiente.' },
      { status: 403 },
    )
  }

  // 2. Valida o token secreto enviado pelo cliente
  // Usa header dedicado em vez de body para separar credencial de payload
  const providedSecret = request.headers.get('x-setup-secret')
  if (!providedSecret || providedSecret !== setupSecret) {
    return Response.json(
      { error: 'Token de setup inválido.' },
      { status: 403 },
    )
  }

  // 3. Bloqueia se o sistema já foi configurado
  // Checked ANTES do parse para responder rápido e não processar dados desnecessariamente
  const alreadySetup = await setupService.isAlreadySetup()
  if (alreadySetup) {
    return Response.json(
      { error: 'O sistema já foi configurado. Esta rota está desativada.' },
      { status: 409 },
    )
  }

  // 4. Valida e parseia o body
  let body: z.infer<typeof setupSchema>
  try {
    body = setupSchema.parse(await request.json())
  } catch (err) {
    if (err instanceof z.ZodError) {
      return Response.json(
        { error: 'Dados inválidos.', details: err.flatten().fieldErrors },
        { status: 400 },
      )
    }
    return Response.json({ error: 'Requisição inválida.' }, { status: 400 })
  }

  // 5. Executa o setup
  try {
    const result = await setupService.run(body)
    return Response.json(result, { status: 201 })
  } catch (err) {
    console.error('[Setup] Failed to run setup:', err)
    return Response.json(
      { error: 'Falha ao configurar o sistema. Tente novamente.' },
      { status: 500 },
    )
  }
}
