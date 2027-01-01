import { BaseException } from './base.exception';

export class AcessoNegadoException extends BaseException {
  constructor(mensagem = 'Acesso negado. Permissão insuficiente.') {
    super(mensagem, 403);
  }
}
