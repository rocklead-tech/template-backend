# backend-template

> ## ATENÇÃO: o módulo `produto` é só um EXEMPLO
> Ele existe para mostrar como um módulo é feito. **Todo projeto novo cria o próprio módulo e APAGA o `produto`.**
> Nada em `shared`, `interno` e `conta` depende dele. A lista exata está em
> [Apagar o exemplo Produto](#apagar-o-exemplo-produto).

Backend base (BFF) do padrão RockLead: NestJS, monólito modular, **sem banco por padrão**, repassando o exemplo Produto
ao `servico-template`. Pronto para copiar e começar um projeto, e para virar uma API com banco quando precisar.

## O que é um BFF (e o que é o bypass)

O BFF (Backend For Frontend) é o **único servidor com que o front fala**. Ele:
- confere o login no `servico-autenticacao` e monta a sessão;
- cifra os ids que o front vê;
- esconde as chaves dos serviços e repassa as chamadas.

**Bypass:** no exemplo Produto o BFF não tem regra nem cópia de dado; quem decide é o `servico-template`. Uma regra passa
a existir no BFF quando ela é **deste aplicativo** (ex.: "só o perfil X exclui", "junta dado de dois serviços"): entra no
service do módulo. Regra que vale para qualquer aplicativo que use o serviço fica no serviço.

## Tecnologias

| Tecnologia | Versão | Para quê |
|---|---|---|
| Node.js | 20 (imagem Docker) | execução |
| TypeScript | 5.9 | linguagem |
| NestJS | 11 | framework (módulos e injeção) |
| Fastify | 5 | servidor HTTP |
| class-validator / class-transformer | 0.14 / 0.5 | validação da entrada |
| Joi | 17 | validação do ambiente |
| Swagger | 11 | documentação da API |
| Throttler | 6 | limite de requisições |
| Winston | 3 | logs com rotação diária |
| TypeORM + pg | 0.3 / 8 | banco, **desligado por padrão** |
| Jest | 30 | testes e cobertura |
| eslint-plugin-boundaries | 7 | fronteiras entre módulos |

## Arquitetura: monólito modular

Um processo, um deploy. O código é dividido **por assunto** em módulos com fronteira; as camadas valem dentro de cada um.

```text
src/
├── main.ts, app.module.ts, app.controller.ts   # infraestrutura, /health e a lista dos módulos
├── interno/                                    # área interna dos devs (login próprio)
├── shared/                                     # sem regra de assunto
│   ├── business/{adapter,service,converter,repository}/
│   │     adapter/servico-http.ts               # cliente HTTP comum dos servico-*
│   ├── controller/                             # painel de parâmetros
│   ├── database/                               # banco opcional (BancoModule, migrations)
│   ├── decorator/ exception/ ids-publicos/ logger/ model/ utils/
│   └── shared.module.ts
└── modules/
    ├── conta/                                  # sessão a partir do token, sem tabela
    └── produto/                                # EXEMPLO: bypass ao servico-template
        ├── produto.module.ts, produto.parametros.ts
        ├── controller/{request,response}/
        └── business/{service,converter,adapter}/
```

Fronteiras (o lint barra o build): um módulo importa só o próprio código, `@shared/*` e a `public/` de outro módulo; o
`shared` nunca importa um módulo; cada módulo exporta só a Facade, ou nada.

### Camadas e fluxo de uma requisição

```text
Front ──Bearer──► Throttler ─► AuthInterceptor ─► IdsPublicosInterceptor ─► ValidationPipe
                                                                                 │
        Controller (recebe o Request, devolve Retorno<T>) ◄──────────────────────┘
             │
        Service (regra do aplicativo; no exemplo, nenhuma)
             │            └─ Converter (contrato do serviço ⇄ resposta do front)
        Adapter do módulo ─► ServicoHttp ──X-Api-Key──► servico-template
```

Toda resposta usa o envelope `{ "dados": [], "paginacao": {}, "mensagem": "" }`; erro leva `mensagem` e, quando houver,
`code`.

## Como subir

Pré-requisitos para usar as telas: o login local e o `servico-template` (porta 3030). Sem eles o backend sobe
normalmente; as rotas que dependem deles respondem 503.

### Sem Docker
```bash
npm ci
cp .env.example .env
npm run start:dev
```

### Com Docker
```bash
docker compose up -d --build                          # backend em http://localhost:3020
npm run auth:subir     # login local em http://localhost:3000, com a conta teste@template.test (npm run auth:descer apaga)
```
O login local é construído de `../servico-autenticacao` (precisa estar ao lado desta pasta). Conta de teste:
`teste@template.test` / `Teste@123`. Ver `.claude/docs/login.md`.

### Endereços

| Endereço | O que é |
|---|---|
| `http://localhost:3020/api` | API |
| `http://localhost:3020/health` | saúde (usado pelo Docker e pelo deploy) |
| `http://localhost:3020/` | área interna (`admin`/`admin` fora de produção) |
| `http://localhost:3020/api/docs` | Swagger (atrás do login interno) |
| `http://localhost:3020/paginas/parametros` | parâmetros do sistema, só leitura |
| `http://localhost:3020/cobertura/` | relatório de cobertura dos testes |

Portas do conjunto: serviço 3030, BFF 3020, front 4400, Postgres do serviço 5450, Postgres opcional do BFF 5451, login 3000.

## Área interna

Menu em `/`, com login de desenvolvedor: ping, health, Swagger, variáveis (segredos mascarados), logs, infra, cobertura e
parâmetros. Com o banco ligado aparece também Migrations. Detalhes em `.claude/docs/area-interna.md`.

## Parâmetros

`VariaveisAmbienteService.get('CHAVE')` lê **ambiente → padrão do catálogo** (não há tabela). Cada módulo registra os seus
em `<modulo>.parametros.ts`. Para mudar um valor, altere o `.env` (ou o painel do servidor) e reinicie.

| Chave | Padrão | Dono |
|---|---|---|
| `SERVICO_AUTENTICACAO_URL` | `http://localhost:3000` | shared |
| `FRONTEND_URL` | `http://localhost:4400` | shared |
| `FUSO_PADRAO` | `America/Sao_Paulo` | shared |
| `SERVICO_TEMPLATE_URL` | `http://localhost:3030` | produto (exemplo) |

Só no ambiente (infraestrutura): `.env.example`, comentado.

## Banco (opcional)

`BANCO_ATIVO=false` é o padrão: nada tenta conectar. Para virar uma API com banco, siga `.claude/docs/ligar-o-banco.md`.

## Testes

**Regra: cobertura de pelo menos 90%** (statements, branches, functions e lines), no total **e em cada módulo**. O
`Dockerfile` roda `npm run test:cov` e **barra a imagem** abaixo disso. A trava não baixa e não se tira arquivo da
cobertura para passar: escreve-se o teste.

| Onde | O que testa |
|---|---|
| `test/unitario/shared/` | o que é do `shared` (ids públicos, exceções, parâmetros, adapters) |
| `test/unitario/<modulo>/` | services, converters e adapter do módulo, com o que é de fora mockado (`test/util/mock.ts`) |
| `test/modulo/` | o `AppModule` sobe (sem banco) e cada módulo exporta só a Facade |

Entram na cobertura: services, converters, adapters (inclusive `ServicoHttp`, onde está a lógica de um BFF), utils,
parâmetros e `public/`. Controllers, Requests, Responses, models, repositories, módulos, `main` e a área interna ficam fora.

```bash
npm test                # tudo
npm run test:produto    # um módulo (test:shared, test:conta, test:modulo)
npm run test:cov        # com a trava; relatório em coverage/index.html e em /cobertura/
npm run lint:fronteiras
```
No Windows, rode de um caminho com o drive em maiúscula (`C:\...`), senão a trava por módulo não acha as pastas.

**Módulo novo:** crie `test/unitario/<modulo>/`, ponha o nome em `MODULOS` no `jest.config.ts` (ganha o project e a
trava) e o script `test:<modulo>` no `package.json`. **Os testes do produto são o modelo a copiar.**

## Deploy (Railway ou outro servidor com Docker)

1. Aponte o serviço para este repositório: o `Dockerfile` roda lint de fronteiras, testes com cobertura e build.
2. No painel, defina o que muda em produção: `NODE_ENV=production`, `CORS_ORIGINS`, `FRONTEND_URL`,
   `SERVICO_AUTENTICACAO_URL`, endereços e chaves dos serviços, `SERVICO_AUTENTICACAO_APP_ID`,
   `ID_PUBLICO_CHAVE` **nova** (`openssl rand -hex 32`), `ACESSO_INTERNO_SENHA` (10+ caracteres) e
   `ACESSO_INTERNO_SECRET`. O `.env.example` vai na imagem como padrão: segredo de produção só no painel.
3. Health check: `/health`. A porta vem de `PORT`.
4. Cadastre o aplicativo no `servico-autenticacao` (`.claude/docs/login.md`).

## Adicionar um módulo, passo a passo

1. Crie `src/modules/<modulo>/<modulo>.module.ts` (exporta `[]` ou a Facade) e inclua no `app.module.ts`.
2. `controller/` com um Request e um Response por arquivo; `business/service/`, `business/converter/`.
3. Serviço externo do assunto: `business/adapter/<x>.adapter.ts` usando o `ServicoHttp` (destino com parâmetro da URL,
   variável da chave e `code` do 503).
4. `<modulo>.parametros.ts` com o endereço (importado no `.module.ts` e em `test/util/parametros.ts`); a chave no Joi do
   `app.module.ts` e no `.env.example`; a dependência em `main.ts`.
5. `eslint.config.mjs` (`DEPENDENCIAS`) e `.claude/rules/monolito-modular.md`.
6. Testes, `MODULOS` no `jest.config.ts`, script `test:<modulo>`.
7. `.claude/docs/api-contracts.md`.

## Criar um projeto a partir deste template

- [ ] Copie a pasta sem `node_modules`, `dist`, `coverage`, `logs` e `.env`.
- [ ] Nome: troque `backend-template`, `frontend-template`, `servico-template`, `Template`, `TEMPLATE` e `template`
      (`package.json`, `package-lock.json`, `main.ts`, `app.controller.ts`, compose, docs).
- [ ] Portas 3020, 5451 e as dos vizinhos (3000, 3030, 4400): `.env.example`, `app.module.ts`, `main.ts`, `Dockerfile`, compose, catálogo de parâmetros.
- [ ] UUID do aplicativo (`7d3f1c52-9a4e-4b86-8f0d-2c61e5a7b930`): `.env.example`, `infra/auth-local/semear.js`, front.
- [ ] Chaves: `ID_PUBLICO_CHAVE` nova e a(s) chave(s) dos serviços.
- [ ] Banco e schema (`backend_template`, `rocklead_template`), se for usar.
- [ ] Domínio de teste (`template.test`): `semear.js` e `docker-compose.auth.yml`.
- [ ] Prefixo do localStorage do front (`template.`), no `frontend-template`.
- [ ] Crie o módulo do primeiro assunto real copiando `produto` e depois **apague o exemplo**.

## Apagar o exemplo Produto

Apague:
- `src/modules/produto/`
- `test/unitario/produto/`

Edite:

| Arquivo | O que tirar |
|---|---|
| `src/app.module.ts` | o import e o item `ProdutoModule`; a linha `SERVICO_TEMPLATE_API_KEY` do Joi |
| `src/main.ts` | a dependência `servico-template` de `dependencias` |
| `jest.config.ts` | `'produto'` de `MODULOS` |
| `package.json` | o script `test:produto` |
| `eslint.config.mjs` | a linha `produto: []` (e o comentário) de `DEPENDENCIAS` |
| `test/util/parametros.ts` | o import de `produto.parametros` |
| `.env.example` e o seu `.env` | o bloco do exemplo: `SERVICO_TEMPLATE_API_KEY` e `SERVICO_TEMPLATE_URL` |
| `docker-compose.yml` | `SERVICO_TEMPLATE_URL` |
| `README.md`, `CLAUDE.md`, `.claude/rules/*.md`, `.claude/docs/{api-contracts,integracao,login,area-interna}.md` | o que descreve o produto e o `servico-template` |

Confira: `npm run build && npm run lint:fronteiras && npm test` e `grep -rniE "produto|SERVICO_TEMPLATE" src test`.
