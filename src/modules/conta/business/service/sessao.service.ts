import { Injectable } from '@nestjs/common';
import { SessaoServerService } from '@shared/business/service/sessao-server.service';
import { SessaoServer } from '@shared/model/sessao-server';
import { JwtPayload } from '@shared/utils/jwt-payload';
import { paraSessaoServer, paraSessaoUsuarioResponse } from '../converter/sessao.converter';
import { SessaoUsuarioResponse } from '../../controller/response/sessao-usuario.response';

/** Monta e guarda a sessão do usuário logado a partir do token (a sessão vale até o token expirar). Sem tabela. */
@Injectable()
export class SessaoService {
  constructor(private readonly store: SessaoServerService) {}

  iniciar(payload: JwtPayload): SessaoServer {
    const sessao = paraSessaoServer(payload);
    this.store.salvar(sessao);
    return sessao;
  }

  /** `POST /autenticacao/logar`: refaz a sessão com os dados do token e devolve o usuário. */
  logar(payload: JwtPayload): SessaoUsuarioResponse {
    return this.responder(this.iniciar(payload));
  }

  /** `GET /autenticacao/logado`: devolve a sessão atual, sem gravar nada. */
  responder(sessao: SessaoServer): SessaoUsuarioResponse {
    return paraSessaoUsuarioResponse(sessao);
  }

  sair(sub: string): void {
    this.store.invalidar(sub);
  }
}
