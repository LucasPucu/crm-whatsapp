import { z } from 'zod'
import { handler } from '@/lib/api'
import { requireAuth } from '@/lib/session'
import { contactService } from '@/services/contact.service'

const filtersSchema = z.object({
  search:   z.string().max(100).optional(),
  page:     z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
})

// GET /api/contacts
// Lista contatos da organização com busca textual e paginação.
export const GET = handler(async (request) => {
  const session = await requireAuth()

  const { searchParams } = new URL(request.url)
  const params = filtersSchema.parse(Object.fromEntries(searchParams))

  const result = await contactService.list(session.organizationId, {
    search:   params.search,
    page:     params.page,
    pageSize: params.pageSize,
  })

  return Response.json(result)
})
