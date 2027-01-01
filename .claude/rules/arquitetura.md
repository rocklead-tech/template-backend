# Arquitetura e mapa de domínios (REGRA OBRIGATÓRIA)

## Camadas (dentro de cada módulo)
| Camada | Pasta | Pode usar |
|---|---|---|
| Controller | `controller/` | services do módulo; devolve `Retorno<T>` |
| Request / Response | `controller/{request,response}/` | um modelo por arquivo |
| Service | `business/service/` | repository próprio, services do módulo, Facades, converters, adapters |
| Converter | `business/converter/` | funções puras |
| Repository (só com banco) | `business/repository/` | TypeORM, tabelas do módulo |
| Adapter | `business/adapter/` | `fetch`; para `servico-*`, o `ServicoHttp` do shared |

## Regras que mais quebram
1. Service não injeta repository de outro domínio; outro módulo só pela Facade.
2. `fetch` só em adapter; endereço sempre por parâmetro do catálogo.
3. Sem tipo anônimo em `@Body()`/`@Query()`; sem `any` em contrato; sem `forwardRef`.
4. Variável só por `VariaveisAmbienteService.get` (infraestrutura: `main.ts`, `app.module.ts`, `interno/`, `database/`).
5. Campo que carrega id segue o nome `id`/`xxxId`: assim o interceptor cifra. Mensagem de erro sem o número.
6. Sem cópia de dado de serviço: pergunte na hora pelo adapter. Serviço fora do ar: 503 com `code`.

## Datas e horas
Instante: ISO 8601 em UTC no JSON (`timestamptz` no banco). Data de calendário: `'YYYY-MM-DD'` como texto. "Hoje" e
períodos pelo `FUSO_PADRAO`, com `shared/utils/data.ts`. Proibido `toISOString().slice(0,10)` e `get/setHours|Date|Month`
em regra.

## Mapa de domínios
| Domínio | Service | Dados | Módulo dono |
|---|---|---|---|
| Sessão do usuário | `SessaoService` | memória (`SessaoServerService`), sem tabela | conta |
| Produto (**exemplo, apagável**) | `ProdutoService` | no `servico-template`; o BFF não guarda | produto |
| Parâmetros | `VariaveisAmbienteService` | ambiente e catálogo | shared |

## Testes (obrigatório)
Módulo novo nasce com testes em `test/unitario/<modulo>/` e entra em `MODULOS` do `jest.config.ts`. Mínimo de 90% em
statements, branches, functions e lines, global e por módulo (o Dockerfile barra a imagem). **A trava nunca baixa, e
nenhum arquivo sai da cobertura para passar.** Os dois lados de cada condição; dependências de fora sempre mockadas.
