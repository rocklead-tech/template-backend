import { Injectable } from '@nestjs/common';
import { SessaoServer } from '../../model/sessao-server';

/**
 * Store de sessões em memória (1 pod). A constante fica fora da classe para que toda instância do serviço (o Nest
 * pode criar mais de uma) enxergue e invalide as mesmas sessões.
 */
const STORE = new Map<string, SessaoServer>();

@Injectable()
export class SessaoServerService {
  salvar(sessao: SessaoServer): void {
    STORE.set(sessao.sub, sessao);
  }

  obter(sub: string): SessaoServer | null {
    const sessao = STORE.get(sub);
    if (!sessao) return null;
    if (sessao.expiraEm < new Date()) {
      STORE.delete(sub);
      return null;
    }
    return sessao;
  }

  invalidar(sub: string): void {
    STORE.delete(sub);
  }
}
