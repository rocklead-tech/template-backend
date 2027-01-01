# Área interna (suporte aos devs)

Código em `src/interno/`, comum aos backends RockLead. Login próprio (usuário e senha de infra, não de cliente), fora do
Nest.

**Única diferença deste backend para os outros:** `registrarAreaInterna` aceita `banco?: boolean` (padrão `true`). O
`main.ts` passa `bancoAtivo()`. Com `false`:
- sem "Migrations" no menu e sem as rotas `/interno/migrations*` (404);
- sem o cartão de banco em `/interno/infra` (`banco` ausente/nulo no JSON);
- `/interno/infra/spec` com `banco: null` e `migrations: null`;
- `/interno/infra/health` sem a dependência de banco (nada aparece como falha);
- a tela inicial sem as versões de TypeORM e pg.

## Menu
| Item | URL |
|---|---|
| Início | `/` |
| Api raiz / Health | `/api` e `/health` (públicos) |
| Swagger | `/api/docs` |
| Variáveis (segredos mascarados) | `/interno/envs` |
| Logs | `/interno/logs` |
| Migrations (só com banco) | `/interno/migrations` |
| Infra | `/interno/infra` |
| Cobertura | `/cobertura/` |
| Parâmetros do sistema (só leitura) | `/paginas/parametros` |

Protegidas: `/`, `/interno`, `/cobertura`, `/api/docs`, `/paginas`. Sem login, navegador vê a tela de login e API
recebe 401. Seis erros em 5 minutos bloqueiam o IP (429).

## Variáveis
`ACESSO_INTERNO_USUARIO`/`SENHA` (fora de produção `admin`/`admin`; em produção a senha precisa ter 10+ caracteres,
senão o login é recusado), `ACESSO_INTERNO_SECRET`, `ACESSO_INTERNO_TTL_HORAS`, `ACESSO_INTERNO_ATIVO`,
`ACESSO_INTERNO_ROTAS_EXTRAS`, `ACESSO_INTERNO_INFRA_TOKEN` (32+; libera só `GET /interno/infra/spec` e `/health` pelo
cabeçalho `X-Infra-Token`).

## Dependências conferidas
servico-autenticacao, servico-template (exemplo) e o front (`main.ts`).
