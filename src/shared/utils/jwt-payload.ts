/** Perfil do servico-autenticacao que dá acesso às rotas `@Admin()`. */
export const PERFIL_ADMIN = 'ADMIN';

/** O que o servico-autenticacao devolve em `POST /api/validar` (o conteúdo do token). */
export class JwtPayload {
  /** Id do usuário no servico-autenticacao, como texto. */
  sub: string;
  id: number;
  nome: string;
  /** Vazio quando a conta não tem sobrenome. */
  sobrenome: string;
  /** null na conta criada pelo celular, até a pessoa informar um e-mail. */
  email: string | null;
  /** Celular confirmado (só dígitos, com 55), quando houver. */
  telefone?: string;
  foto?: string;
  perfis: string[];
  permissoes: string[];
  /** `INTERNO`, `GOOGLE`, `META`, `GITHUB`, `MICROSOFT` ou `CELULAR`. */
  provedor: string;
  iat: number;
  exp: number;
}
