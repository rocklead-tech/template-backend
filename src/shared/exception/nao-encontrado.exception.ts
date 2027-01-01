import { BaseException } from './base.exception';

export class NaoEncontradoException extends BaseException {
  /** `mensagem` substitui o texto padrão (ex.: a mensagem que veio de um serviço). */
  // O id não entra na mensagem: com ids públicos, o número revelaria o id cifrado (skill arquitetura-backend, 5.1).
  constructor(recurso: string, _id: string | number, mensagem?: string) {
    super(mensagem ?? `${recurso} não encontrado.`, 404);
  }
}
