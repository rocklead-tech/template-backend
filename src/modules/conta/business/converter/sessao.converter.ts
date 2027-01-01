import { SessaoServer } from '@shared/model/sessao-server';
import { JwtPayload, PERFIL_ADMIN } from '@shared/utils/jwt-payload';
import { SessaoUsuarioResponse } from '../../controller/response/sessao-usuario.response';

export function paraSessaoServer(payload: JwtPayload): SessaoServer {
  const perfis = payload.perfis ?? [];
  return {
    sub: payload.sub,
    nome: payload.nome,
    sobrenome: payload.sobrenome || null,
    email: payload.email || null,
    foto: payload.foto || null,
    perfis,
    admin: perfis.includes(PERFIL_ADMIN),
    provedor: payload.provedor,
    expiraEm: new Date(payload.exp * 1000),
  };
}

export function paraSessaoUsuarioResponse(sessao: SessaoServer): SessaoUsuarioResponse {
  return {
    usuario: { id: sessao.sub, nome: sessao.nome, sobrenome: sessao.sobrenome, email: sessao.email, foto: sessao.foto },
    perfis: sessao.perfis,
    admin: sessao.admin,
    provedor: sessao.provedor,
  };
}
