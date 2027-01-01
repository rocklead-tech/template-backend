# Integrações

## Cliente HTTP comum (`src/shared/business/adapter/servico-http.ts`)
Base por parâmetro do catálogo, `X-Api-Key` de variável de ambiente, timeout de 5 s, JSON no envelope `Retorno`.

| Resposta do serviço | O que o BFF devolve |
|---|---|
| 2xx com envelope | o envelope |
| 400, 404, 409, 422 | mesmo status, mensagem e `code` |
| 401, 403, 429, 5xx, outro status, resposta fora do formato, timeout, rede | 503 com o `code` do destino |

O log leva status e rota, nunca a query, o corpo ou a chave.

Para integrar outro serviço: um `DestinoServico` e um adapter no módulo dono; parâmetro da URL em
`<modulo>.parametros.ts`; chave no Joi e no `.env.example`; dependência no `main.ts`.

## servico-autenticacao
`POST {SERVICO_AUTENTICACAO_URL}/api/validar` com `{ token, aplicativo }`. 4xx vira 401; 429, 5xx e falha viram 503.

## servico-template (EXEMPLO, usado só pelo módulo produto)
`{SERVICO_TEMPLATE_URL}/api/produtos...` com `X-Api-Key: SERVICO_TEMPLATE_API_KEY` (igual à
`CHAVE_APLICATIVO_TEMPLATE` de lá). Sai junto com o módulo.
