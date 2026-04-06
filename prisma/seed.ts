import { PrismaClient, UserRole } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Seeding database...')

  // ─── Organization ─────────────────────────────────────────────────────────
  const org = await prisma.organization.upsert({
    where: { slug: 'acme' },
    update: {},
    create: {
      name: 'Acme Corp',
      slug: 'acme',
    },
  })
  console.log(`✓ Organization: ${org.name}`)

  // ─── Users ────────────────────────────────────────────────────────────────
  const passwordHash = await bcrypt.hash('password123', 10)

  const users = await Promise.all([
    prisma.user.upsert({
      where: { email_organizationId: { email: 'admin@acme.com', organizationId: org.id } },
      update: {},
      create: {
        organizationId: org.id,
        name: 'Admin',
        email: 'admin@acme.com',
        passwordHash,
        role: UserRole.ADMIN,
      },
    }),
    prisma.user.upsert({
      where: { email_organizationId: { email: 'ana@acme.com', organizationId: org.id } },
      update: {},
      create: {
        organizationId: org.id,
        name: 'Ana Lima',
        email: 'ana@acme.com',
        passwordHash,
        role: UserRole.AGENT,
      },
    }),
    prisma.user.upsert({
      where: { email_organizationId: { email: 'carlos@acme.com', organizationId: org.id } },
      update: {},
      create: {
        organizationId: org.id,
        name: 'Carlos Melo',
        email: 'carlos@acme.com',
        passwordHash,
        role: UserRole.AGENT,
      },
    }),
  ])
  console.log(`✓ Users: ${users.map((u) => u.name).join(', ')}`)

  // ─── Pipeline ─────────────────────────────────────────────────────────────
  const pipeline = await prisma.pipeline.upsert({
    where: { id: 'pipeline-seed-1' },
    update: {},
    create: {
      id: 'pipeline-seed-1',
      organizationId: org.id,
      name: 'Vendas',
      isDefault: true,
    },
  })

  const stageNames = ['Novo Lead', 'Qualificação', 'Proposta', 'Fechamento']
  const stages = await Promise.all(
    stageNames.map((name, index) =>
      prisma.pipelineStage.upsert({
        where: { id: `stage-seed-${index}` },
        update: {},
        create: {
          id: `stage-seed-${index}`,
          pipelineId: pipeline.id,
          name,
          order: index,
        },
      })
    )
  )
  console.log(`✓ Pipeline: "${pipeline.name}" com ${stages.length} estágios`)

  // ─── Tags ─────────────────────────────────────────────────────────────────
  const tagData = [
    { name: 'VIP', color: '#f59e0b' },
    { name: 'Urgente', color: '#ef4444' },
    { name: 'Frio', color: '#3b82f6' },
    { name: 'Quente', color: '#f97316' },
  ]
  const tags = await Promise.all(
    tagData.map((t) =>
      prisma.tag.upsert({
        where: { name_organizationId: { name: t.name, organizationId: org.id } },
        update: {},
        create: { organizationId: org.id, ...t },
      })
    )
  )
  console.log(`✓ Tags: ${tags.map((t) => t.name).join(', ')}`)

  // ─── Contacts + Conversations + Deals ─────────────────────────────────────
  const contactsData = [
    { name: 'Bruno Ferreira', phoneNumber: '5511991110001', company: 'Tech Solutions' },
    { name: 'Camila Souza',   phoneNumber: '5511991110002', company: 'Design Studio' },
    { name: 'Diego Martins',  phoneNumber: '5511991110003', company: 'LogiMove' },
    { name: 'Elisa Costa',    phoneNumber: '5511991110004', company: 'Varejo Plus' },
    { name: 'Felipe Ramos',   phoneNumber: '5511991110005', company: 'Fintech X' },
  ]

  for (let i = 0; i < contactsData.length; i++) {
    const data = contactsData[i]!

    const contact = await prisma.contact.upsert({
      where: { phoneNumber_organizationId: { phoneNumber: data.phoneNumber, organizationId: org.id } },
      update: {},
      create: {
        organizationId: org.id,
        name: data.name,
        phoneNumber: data.phoneNumber,
        company: data.company,
      },
    })

    // Conversation para cada contato
    await prisma.conversation.create({
      data: {
        organizationId: org.id,
        contactId: contact.id,
        status: i === 0 ? 'OPEN' : i === 1 ? 'PENDING' : 'RESOLVED',
        assignedToId: i < 2 ? users[1]!.id : null,
        lastMessageAt: new Date(Date.now() - i * 3_600_000), // escalonado
      },
    })

    // Deal nos primeiros 3 contatos
    if (i < 3) {
      await prisma.deal.create({
        data: {
          organizationId: org.id,
          contactId: contact.id,
          pipelineId: pipeline.id,
          stageId: stages[i]!.id,
          title: `Proposta ${data.company}`,
          value: (i + 1) * 2500,
          status: 'OPEN',
        },
      })
    }
  }
  console.log(`✓ Contacts (${contactsData.length}), Conversations e Deals criados`)

  console.log('\n✅ Seed concluído com sucesso!')
  console.log('\nAcesso de teste:')
  console.log('  Email:    admin@acme.com')
  console.log('  Senha:    password123')
}

main()
  .catch((e) => {
    console.error('❌ Seed falhou:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
