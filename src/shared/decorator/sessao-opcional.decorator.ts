import { SetMetadata } from '@nestjs/common';

export const IS_SESSAO_OPCIONAL_KEY = 'isSessaoOpcional';

/**
 * Junto com `@Publico()`, para rota pública que muda a resposta quando há alguém logado (ex.: "você participa"): com um
 * `Authorization: Bearer` válido, o AuthInterceptor monta a sessão como numa rota logada (`@SessaoAtual()` preenchida);
 * sem token, com token inválido ou com o serviço de autenticação fora, a rota segue anônima. Nunca barra.
 * Só nas rotas que precisam: cada uso consulta o servico-autenticacao.
 */
export const SessaoOpcional = () => SetMetadata(IS_SESSAO_OPCIONAL_KEY, true);
