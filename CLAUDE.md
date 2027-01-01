# backend-template (BFF)

Backend NestJS (Fastify), monólito modular, sem banco por padrão. Porta 3020. Visão completa no `README.md`.

## Regras obrigatórias
- Leia `.claude/rules/arquitetura.md` e `.claude/rules/monolito-modular.md` antes de editar.
- **`src/modules/produto/` é EXEMPLO.** Projeto novo cria o próprio módulo e apaga o produto (README, "Apagar o exemplo
  Produto"). `shared`, `interno` e `conta` não citam nem dependem dele.
- **Testes:** módulo novo nasce com testes; cobertura mínima de 90% nas quatro medidas, global e por módulo. A trava
  nunca baixa e nenhum arquivo sai da cobertura para passar.
- O BFF é o único servidor do front; id do banco nunca sai cru (`src/shared/ids-publicos/`).
- Não logar token, chave, segredo nem corpo de requisição.

## Comandos
`npm run start:dev` · `npm run build` · `npm test` · `npm run test:cov` · `npm run lint:fronteiras`
(`npm run lint` tem `--fix` e reescreve arquivos.)

## Docs
`.claude/docs/`: `api-contracts`, `area-interna`, `integracao`, `decisoes-arquitetura`, `ligar-o-banco`, `login`.
