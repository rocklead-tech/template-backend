import { BaseException } from './base.exception';

/** 503: um serviço do ecossistema não respondeu. A pessoa pode tentar de novo. `code` opcional. */
export class ServicoIndisponivelException extends BaseException {
  constructor(mensagem: string, code?: string) {
    super(mensagem, 503, code);
  }
}
