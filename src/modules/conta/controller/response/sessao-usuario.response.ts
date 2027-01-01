import { UsuarioSessaoResponse } from './usuario-sessao.response';

export interface SessaoUsuarioResponse {
  usuario: UsuarioSessaoResponse;
  perfis: string[];
  admin: boolean;
  provedor: string;
}
