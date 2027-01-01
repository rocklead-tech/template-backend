# Contratos da API

Base `http://localhost:3020/api`. Envelope: `{ "dados": T[], "paginacao": {...}|{}, "mensagem": "" }`. Erro:
`{ "dados": [], "mensagem": "...", "code"?: "..." }`. Na validação (400), `mensagem` é uma **lista** de textos (a do próprio BFF e a repassada do serviço).
Ids saem cifrados (texto de 22 caracteres) e voltam assim; id cru dá 400 `ID_INVALIDO`.

## Sistema
| Rota | Acesso | Resposta |
|---|---|---|
| `GET /health` (sem `/api`) | público | Terminus; com banco, inclui `banco_de_dados` |
| `GET /api` | público | ping |

## Conta (Bearer)
| Rota | Status | Resposta |
|---|---|---|
| `POST /api/autenticacao/logar` | 201 | `[SessaoUsuarioResponse]` |
| `GET /api/autenticacao/logado` | 200 | `[SessaoUsuarioResponse]` |
| `POST /api/autenticacao/sair` | 201 | vazio, "Sessão encerrada." |

`SessaoUsuarioResponse`: `{ "usuario": { "id", "nome", "sobrenome": string|null, "email": string|null, "foto": string|null }, "perfis": string[], "admin": boolean, "provedor": string }`.
Erros: 401 sem token ou token inválido; 503 login fora do ar.

## Produto (EXEMPLO; apague junto com o módulo) (Bearer)
| Rota | Entrada | Resposta |
|---|---|---|
| `GET /api/produtos` | `busca?` (máx. 120), `situacao?` ATIVO\|INATIVO, `pagina?` (≥1), `limite?` (1..100) | lista paginada |
| `GET /api/produtos/:id` | | `[Produto]` |
| `POST /api/produtos` | `ProdutoRequest` | 201 `[Produto]`, "Produto cadastrado." |
| `PUT /api/produtos/:id` | `ProdutoRequest` | `[Produto]`, "Produto atualizado." |
| `PATCH /api/produtos/:id/situacao` | `{ "situacao" }` | `[Produto]`, "Produto ativado."/"Produto inativado." |
| `DELETE /api/produtos/:id` | | `[]`, "Produto excluído." |

`ProdutoRequest`: `{ codigo: 1..40 [A-Za-z0-9._-], nome: 2..120, descricao?: string|null (máx. 1000), preco: number 0..9999999999.99 (até 2 casas), situacao?: ATIVO|INATIVO }`.
`Produto`: `{ id, codigo, nome, descricao, preco, situacao, criadoEm, atualizadoEm }`.

Erros: 400 validação ou `ID_INVALIDO`; 401; 404 `PRODUTO_NAO_ENCONTRADO`; 409 `PRODUTO_CODIGO_EM_USO`;
422 `PRODUTO_LIMITE_ATINGIDO` (limite configurado no serviço); 503 `SERVICO_TEMPLATE_INDISPONIVEL`; 429 limite de
requisições. Id da URL fora do formato: 404.
