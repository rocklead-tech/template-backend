# Migrations

Vazia de propósito: este backend sobe sem banco (`BANCO_ATIVO=false`). O passo a passo para ligar o banco, com exemplo
de entidade, migration e repository, está em `.claude/docs/ligar-o-banco.md`.

- Um arquivo por mudança: `<timestamp>-<modulo>-<assunto>.ts` (ex.: `1800000000000-pedido-schema.ts`), com o `name`
  terminando no mesmo timestamp.
- Todas as migrations de todos os módulos ficam aqui.
- Migration já publicada não muda: crie outra.
- Criar um arquivo vazio: `npx typeorm migration:create src/shared/database/migrations/<modulo>-<assunto>`.
- Rodar: `npm run migration:run` (ou, no servidor, área interna → Migrations → Executar pendentes).
