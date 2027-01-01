/** Sessão do usuário logado, guardada em memória no servidor até o token expirar (não é tabela). */
export class SessaoServer {
  /** `sub` do token (id do usuário no servico-autenticacao). */
  sub: string;
  nome: string;
  sobrenome: string | null;
  email: string | null;
  foto: string | null;
  perfis: string[];
  admin: boolean;
  provedor: string;
  expiraEm: Date;
}
