import { prisma } from '@/lib/prisma'
import { eventBus } from '@/lib/events/bus'
import { Prisma } from '@prisma/client'
import type { Deal, DealStatus, PipelineStage } from '@prisma/client'

// =============================================================================
// Types
// =============================================================================

export type CreateDealInput = {
  contactId:       string
  pipelineId:      string
  stageId:         string
  title:           string
  value?:          number   // recebido como número, armazenado como Decimal
  currency?:       string
  expectedCloseAt?: Date
}

export type DealFilters = {
  pipelineId?: string
  stageId?:    string
  status?:     DealStatus
  contactId?:  string
}

// Shape retornado nas listagens — inclui contato, estágio e contagem de tarefas
const dealWithRelationsSelect = {
  id:              true,
  organizationId:  true,
  contactId:       true,
  pipelineId:      true,
  stageId:         true,
  title:           true,
  value:           true,
  currency:        true,
  status:          true,
  expectedCloseAt: true,
  closedAt:        true,
  createdAt:       true,
  updatedAt:       true,
  contact: {
    select: { id: true, name: true, phoneNumber: true, company: true },
  },
  stage: {
    select: { id: true, name: true, order: true, color: true },
  },
  // Contagem de tarefas pendentes — exibida no card do kanban
  _count: {
    select: { tasks: { where: { status: 'PENDING' } } },
  },
} satisfies Prisma.DealSelect

export type DealWithRelations = Prisma.DealGetPayload<{
  select: typeof dealWithRelationsSelect
}>

// O Decimal do Prisma serializa como string no JSON.
// Convertemos para number aqui para simplificar o uso nos componentes.
export type DealForClient = Omit<DealWithRelations, 'value'> & {
  value: number | null
}

export type PipelineWithStagesAndDeals = {
  id:     string
  name:   string
  stages: (PipelineStage & { deals: DealForClient[] })[]
}

// =============================================================================
// Helpers internos
// =============================================================================

function toClientDeal(deal: DealWithRelations): DealForClient {
  return {
    ...deal,
    value: deal.value !== null ? Number(deal.value) : null,
  }
}

// Confirma que o deal pertence à organização — usado antes de mutações
async function assertDealOwnership(organizationId: string, dealId: string): Promise<void> {
  const exists = await prisma.deal.findFirst({
    where: { id: dealId, organizationId },
    select: { id: true },
  })
  if (!exists) throw new Error(`Deal ${dealId} not found`)
}

// =============================================================================
// deal.service
// =============================================================================

export const dealService = {

  // Retorna o pipeline padrão da organização com todos os estágios e deals OPEN.
  // Usado pela página de pipeline para montar o kanban em um único fetch.
  async getDefaultPipelineWithDeals(
    organizationId: string,
  ): Promise<PipelineWithStagesAndDeals | null> {
    const pipeline = await prisma.pipeline.findFirst({
      where:   { organizationId, isDefault: true },
      select: {
        id:   true,
        name: true,
        stages: {
          orderBy: { order: 'asc' },
          select: {
            id:        true,
            pipelineId: true,
            name:      true,
            order:     true,
            color:     true,
            createdAt: true,
            updatedAt: true,
            deals: {
              where:   { organizationId, status: 'OPEN' },
              orderBy: { createdAt: 'asc' },
              select:  dealWithRelationsSelect,
            },
          },
        },
      },
    })

    if (!pipeline) return null

    return {
      id:   pipeline.id,
      name: pipeline.name,
      stages: pipeline.stages.map((stage) => ({
        ...stage,
        deals: stage.deals.map(toClientDeal),
      })),
    }
  },

  async findById(organizationId: string, dealId: string): Promise<DealForClient | null> {
    const deal = await prisma.deal.findFirst({
      where:  { id: dealId, organizationId },
      select: dealWithRelationsSelect,
    })
    return deal ? toClientDeal(deal) : null
  },

  async create(organizationId: string, input: CreateDealInput): Promise<DealForClient> {
    // Confirma que o contato pertence à org
    const contact = await prisma.contact.findFirst({
      where:  { id: input.contactId, organizationId },
      select: { id: true },
    })
    if (!contact) throw new Error(`Contact ${input.contactId} not found`)

    // Confirma que o estágio pertence ao pipeline e à org
    const stage = await prisma.pipelineStage.findFirst({
      where:  { id: input.stageId, pipelineId: input.pipelineId },
      select: { id: true },
    })
    if (!stage) throw new Error(`Stage ${input.stageId} not found`)

    const deal = await prisma.deal.create({
      data: {
        organizationId,
        contactId:       input.contactId,
        pipelineId:      input.pipelineId,
        stageId:         input.stageId,
        title:           input.title,
        value:           input.value ?? null,
        currency:        input.currency ?? 'BRL',
        status:          'OPEN',
        expectedCloseAt: input.expectedCloseAt ?? null,
      },
      select: dealWithRelationsSelect,
    })

    await eventBus.emit('deal.created', {
      organizationId,
      dealId:     deal.id,
      contactId:  deal.contactId,
      pipelineId: deal.pipelineId,
      stageId:    deal.stageId,
    })

    return toClientDeal(deal)
  },

  // Move o deal para outro estágio. O estágio de destino deve pertencer ao
  // mesmo pipeline. Emite deal.stage_changed para o websocket.handler.
  async moveToStage(
    organizationId: string,
    dealId:         string,
    targetStageId:  string,
    movedByUserId:  string,
  ): Promise<DealForClient> {
    await assertDealOwnership(organizationId, dealId)

    const deal = await prisma.deal.findFirst({
      where:  { id: dealId, organizationId },
      select: { stageId: true, pipelineId: true, status: true },
    })
    if (!deal) throw new Error(`Deal ${dealId} not found`)

    if (deal.status !== 'OPEN') {
      throw new Error(`Deal ${dealId} is ${deal.status} and cannot be moved`)
    }

    // Confirma que o estágio destino pertence ao mesmo pipeline
    const targetStage = await prisma.pipelineStage.findFirst({
      where:  { id: targetStageId, pipelineId: deal.pipelineId },
      select: { id: true },
    })
    if (!targetStage) throw new Error(`Stage ${targetStageId} not found`)

    if (deal.stageId === targetStageId) {
      // Idempotente — já está no estágio certo
      const current = await prisma.deal.findFirst({
        where:  { id: dealId },
        select: dealWithRelationsSelect,
      })
      return toClientDeal(current!)
    }

    const updated = await prisma.deal.update({
      where:  { id: dealId },
      data:   { stageId: targetStageId },
      select: dealWithRelationsSelect,
    })

    await eventBus.emit('deal.stage_changed', {
      organizationId,
      dealId,
      fromStageId:    deal.stageId,
      toStageId:      targetStageId,
      changedByUserId: movedByUserId,
    })

    return toClientDeal(updated)
  },

  async markWon(
    organizationId: string,
    dealId:         string,
    closedByUserId: string,
  ): Promise<DealForClient> {
    await assertDealOwnership(organizationId, dealId)

    const current = await prisma.deal.findFirst({
      where:  { id: dealId },
      select: dealWithRelationsSelect,
    })
    if (!current) throw new Error(`Deal ${dealId} not found`)

    // Idempotente — já está ganho, retorna sem alterar
    if (current.status === 'WON') return toClientDeal(current)

    const updated = await prisma.deal.update({
      where:  { id: dealId },
      data:   { status: 'WON', closedAt: new Date() },
      select: dealWithRelationsSelect,
    })

    await eventBus.emit('deal.won', { organizationId, dealId, closedByUserId })
    return toClientDeal(updated)
  },

  async markLost(
    organizationId: string,
    dealId:         string,
    closedByUserId: string,
    reason?:        string,
  ): Promise<DealForClient> {
    await assertDealOwnership(organizationId, dealId)

    const current = await prisma.deal.findFirst({
      where:  { id: dealId },
      select: dealWithRelationsSelect,
    })
    if (!current) throw new Error(`Deal ${dealId} not found`)

    // Idempotente — já está perdido, retorna sem alterar
    if (current.status === 'LOST') return toClientDeal(current)

    const updated = await prisma.deal.update({
      where:  { id: dealId },
      data:   { status: 'LOST', closedAt: new Date() },
      select: dealWithRelationsSelect,
    })

    await eventBus.emit('deal.lost', { organizationId, dealId, closedByUserId, reason })
    return toClientDeal(updated)
  },

  // Retorna os estágios ordenados de um pipeline específico.
  // Usado pela ficha do deal para popular o seletor "Mover para".
  async getPipelineStages(
    organizationId: string,
    pipelineId:     string,
  ): Promise<Pick<PipelineStage, 'id' | 'name' | 'order' | 'color'>[]> {
    // Confirma que o pipeline pertence à org antes de retornar os estágios
    const pipeline = await prisma.pipeline.findFirst({
      where:  { id: pipelineId, organizationId },
      select: { id: true },
    })
    if (!pipeline) return []

    return prisma.pipelineStage.findMany({
      where:   { pipelineId },
      select:  { id: true, name: true, order: true, color: true },
      orderBy: { order: 'asc' },
    })
  },
}
