# Login

## Fluxo
1. O front busca as formas de entrar em `GET {auth}/api/auth/formas?id=<aplicativo>`.
2. A pessoa entra no `servico-autenticacao`, que volta para `<front>/auth/callback?token=...`.
3. O front chama `POST /api/autenticacao/logar` com `Authorization: Bearer <token>`.
4. O BFF confere o token (`POST {auth}/api/validar`, com o UUID do aplicativo), monta a sessão em memória e devolve o
   usuário (id cifrado), os perfis e `admin`.
5. Toda rota não `@Publico()` repete a conferência. `POST /api/autenticacao/sair` apaga a sessão do BFF.

`@Admin()` exige o perfil `ADMIN`.

## Local (só para testar)
`npm run auth:subir` (`npm run auth:descer` apaga): `docker-compose.auth.yml` com Postgres próprio e o auth de
`../servico-autenticacao` na 3000. Depois de subir, o script roda o `infra/auth-local/semear.js` dentro do container
(`docker compose exec -T auth node - < semear.js`, sem arquivo montado: funciona no Linux e no Docker do WSL) e reinicia o
auth, para ele reler os parâmetros. O `semear.js` zera os valores de produção das migrations de lá, cadastra o aplicativo Template
(`7d3f1c52-9a4e-4b86-8f0d-2c61e5a7b930`), os perfis `CLIENTE`, `COLABORADOR`, `ADMIN`, a origem
`http://localhost:4400` e a conta `teste@template.test` / `Teste@123` (ADMIN). É idempotente.

## Produção (no servico-autenticacao)
1. Cadastrar o aplicativo (nome e UUID) e pôr o UUID em `SERVICO_AUTENTICACAO_APP_ID` e no front.
2. Perfis: `COLABORADOR` (é o que o serviço dá a quem entra pela primeira vez), `ADMIN` e os do projeto.
3. Variável do aplicativo `REDIRECT_ORIGENS` com a origem do front.
4. Credenciais dos provedores (Google etc.) do aplicativo.
5. `CORS_ORIGINS` do auth incluindo a origem do front.
6. Login por senha desligado (`LOGIN_INTERNO_TESTES` diferente de `true`).
