import { HttpException } from '@nestjs/common';

export class BaseException extends HttpException {
  /**
   * `code` (opcional): identificador estável do erro para o front (ex.: CPF_INVALIDO); vai no corpo da resposta.
   * `extras` (opcional): campos a mais no corpo (ex.: `segundos` do 429).
   */
  constructor(mensagem: string, statusCode: number, code?: string, extras?: Record<string, unknown>) {
    super({ mensagem, statusCode, ...(code ? { code } : {}), ...(extras ?? {}) }, statusCode);
  }
}
