import { BaseException } from './base.exception';

/** 429: o limite de uso foi atingido. `segundos` (opcional) diz em quanto tempo a pessoa pode tentar de novo. */
export class LimiteException extends BaseException {
  constructor(mensagem: string, code?: string, segundos?: number) {
    super(mensagem, 429, code, segundos === undefined ? undefined : { segundos });
  }
}
