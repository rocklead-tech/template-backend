/**
 * O banco está ligado? (`BANCO_ATIVO=true`). Lida na montagem do AppModule, na área interna e no /health. Precisa do
 * `.env` já carregado (`import 'dotenv/config'` no topo de quem chama na subida).
 */
export function bancoAtivo(): boolean {
  return process.env.BANCO_ATIVO === 'true';
}
