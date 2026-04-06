import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'

// =============================================================================
// Types
// =============================================================================

export type SetupInput = {
  organizationName:  string
  adminName:         string
  adminEmail:        string
  adminPassword:     string
  waPhoneNumberId?:  string
  waAccessToken?:    string
  waBusinessId?:     string
}

export type SetupResult = {
  organizationId: string
  userId:         string
}

// =============================================================================
// setup.service
//
// Executado UMA vez na vida do sistema — cria org + ADMIN + pipeline padrão.
// Nunca deve ser chamado de dentro de componentes ou via route protegida por auth,
// pois neste ponto ainda não existe nenhum usuário autenticado.
// =============================================================================

export const setupService = {

  // Retorna true se o sistema já foi configurado (existe ao menos 1 organização).
  // Usado pelo middleware e pela API para bloquear setup repetido.
  async isAlreadySetup(): Promise<boolean> {
    const count = await prisma.organization.count()
    return count > 0
  },

  // Cria a organização, o pipeline padrão e o primeiro usuário ADMIN.
  // Tudo dentro de uma transação — se qualquer passo falhar, nenhuma alteração persiste.
  async run(input: SetupInput): Promise<SetupResult> {
    // Gera o slug a partir do nome da organização
    const slug = input.organizationName
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      || 'organizacao'

    const passwordHash = await bcrypt.hash(input.adminPassword, 12)

    return prisma.$transaction(async (tx) => {
      // 1. Organização
      const organization = await tx.organization.create({
        data: {
          name:            input.organizationName.trim(),
          slug,
          waPhoneNumberId: input.waPhoneNumberId?.trim() || null,
          waAccessToken:   input.waAccessToken?.trim()   || null,
          waBusinessId:    input.waBusinessId?.trim()    || null,
        },
      })

      // 2. Usuário ADMIN
      const user = await tx.user.create({
        data: {
          organizationId: organization.id,
          name:           input.adminName.trim(),
          email:          input.adminEmail.toLowerCase().trim(),
          passwordHash,
          role:           'ADMIN',
          status:         'ACTIVE',
        },
      })

      // 3. Pipeline padrão com 4 estágios — o CRM fica operacional imediatamente
      const pipeline = await tx.pipeline.create({
        data: {
          organizationId: organization.id,
          name:           'Pipeline Principal',
          isDefault:      true,
        },
      })

      const defaultStages = [
        { name: 'Novo Lead',    order: 0, color: '#6366f1' },
        { name: 'Qualificação', order: 1, color: '#8b5cf6' },
        { name: 'Proposta',     order: 2, color: '#f59e0b' },
        { name: 'Fechamento',   order: 3, color: '#10b981' },
      ]

      await tx.pipelineStage.createMany({
        data: defaultStages.map((s) => ({ ...s, pipelineId: pipeline.id })),
      })

      return {
        organizationId: organization.id,
        userId:         user.id,
      }
    })
  },
}
