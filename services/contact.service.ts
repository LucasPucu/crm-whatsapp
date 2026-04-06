import { prisma } from '@/lib/prisma'
import { eventBus } from '@/lib/events/bus'
import { Prisma } from '@prisma/client'
import type { Contact } from '@prisma/client'

// =============================================================================
// Types
// =============================================================================

export type CreateContactInput = {
  name: string
  phoneNumber: string
  email?: string
  company?: string
}

export type ContactFilters = {
  search?: string      // busca por name, phoneNumber ou company
  page?: number
  pageSize?: number
}

export type ContactListResult = {
  items: Contact[]
  total: number
  page: number
  pageSize: number
}

// =============================================================================
// contact.service
// =============================================================================

export const contactService = {

  // Busca um contato pelo ID dentro da organização.
  // Retorna null se não encontrado — o chamador decide se isso é erro.
  async findById(organizationId: string, id: string): Promise<Contact | null> {
    return prisma.contact.findFirst({
      where: { id, organizationId },
    })
  },

  // Busca um contato pelo número de telefone.
  async findByPhone(organizationId: string, phoneNumber: string): Promise<Contact | null> {
    return prisma.contact.findUnique({
      where: { phoneNumber_organizationId: { phoneNumber, organizationId } },
    })
  },

  // Cria um novo contato e emite o evento de domínio.
  // Lança P2002 do Prisma se o phoneNumber já existir na org — o chamador trata.
  async create(organizationId: string, input: CreateContactInput): Promise<Contact> {
    const contact = await prisma.contact.create({
      data: {
        organizationId,
        name: input.name,
        phoneNumber: input.phoneNumber,
        email: input.email ?? null,
        company: input.company ?? null,
      },
    })

    await eventBus.emit('contact.created', {
      organizationId,
      contactId: contact.id,
      phoneNumber: contact.phoneNumber,
    })

    return contact
  },

  // Busca um contato pelo telefone. Se não existir, cria.
  // Padrão usado pelo inbound worker para cada mensagem recebida.
  // Retorna { contact, created } para que o chamador saiba se houve criação.
  //
  // Trata race condition: dois workers com o mesmo número simultâneo.
  // O @@unique([phoneNumber, organizationId]) garante que só um cria —
  // o outro recebe P2002 e busca o contato criado pelo vencedor.
  async findOrCreate(
    organizationId: string,
    phoneNumber: string,
    fallbackName?: string,
  ): Promise<{ contact: Contact; created: boolean }> {
    const existing = await prisma.contact.findUnique({
      where: { phoneNumber_organizationId: { phoneNumber, organizationId } },
    })

    if (existing) {
      return { contact: existing, created: false }
    }

    try {
      // Nome é o número até ter um contato identificado
      const contact = await contactService.create(organizationId, {
        name: fallbackName ?? phoneNumber,
        phoneNumber,
      })
      return { contact, created: true }
    } catch (err: unknown) {
      // Outro processo criou o contato entre nosso findUnique e create
      if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== 'P2002') {
        throw err
      }

      const contact = await prisma.contact.findUnique({
        where: { phoneNumber_organizationId: { phoneNumber, organizationId } },
      })
      if (!contact) {
        throw new Error(`P2002 raised but contact not found for phone ${phoneNumber}`)
      }

      return { contact, created: false }
    }
  },

  // Lista contatos com busca textual e paginação.
  async list(organizationId: string, filters: ContactFilters = {}): Promise<ContactListResult> {
    const page     = Math.max(1, filters.page ?? 1)
    const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 25))
    const skip     = (page - 1) * pageSize

    const where: Prisma.ContactWhereInput = { organizationId }

    if (filters.search) {
      const term = filters.search.trim()
      where.OR = [
        { name:        { contains: term, mode: 'insensitive' } },
        { phoneNumber: { contains: term } },
        { company:     { contains: term, mode: 'insensitive' } },
      ]
    }

    const [items, total] = await prisma.$transaction([
      prisma.contact.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      prisma.contact.count({ where }),
    ])

    return { items, total, page, pageSize }
  },
}
