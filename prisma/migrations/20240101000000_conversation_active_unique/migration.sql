-- Garante que um contato só pode ter uma conversa ativa (OPEN ou PENDING) por vez.
-- Conversas resolvidas (RESOLVED, ARCHIVED) não são afetadas — histórico ilimitado.
--
-- Partial unique index: a constraint só se aplica às linhas onde a condição WHERE é verdadeira.
-- Isso não é possível via @@unique do Prisma — precisa ser raw SQL.
--
-- Para desfazer: DROP INDEX IF EXISTS conversations_one_active_per_contact;

CREATE UNIQUE INDEX conversations_one_active_per_contact
  ON conversations (contact_id)
  WHERE status IN ('OPEN', 'PENDING');
