import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { FastifyReply, FastifyRequest } from 'fastify';
import { CifraIds, IDS_PUBLICOS_REQUISICAO } from '../ids-publicos/cifra-ids';
import { BaseException } from './base.exception';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  constructor(private readonly cifra: CifraIds) {}

  catch(excecao: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const resposta = ctx.getResponse<FastifyReply>();
    const requisicao = ctx.getRequest<FastifyRequest>() as unknown as Record<string, unknown> | undefined;

    let statusCode = 500;
    let mensagem = 'Ocorreu um erro inesperado. Tente novamente.';
    // Campos extras: o `code` das exceções do projeto e o corpo próprio de outras HttpException.
    let extras: Record<string, unknown> = {};

    if (excecao instanceof BaseException) {
      statusCode = excecao.getStatus();
      const {
        mensagem: m,
        statusCode: _s,
        ...resto
      } = excecao.getResponse() as {
        mensagem?: string;
        statusCode?: number;
        [campo: string]: unknown;
      };
      mensagem = m ?? excecao.message;
      extras = resto;
    } else if (excecao instanceof HttpException) {
      statusCode = excecao.getStatus();
      const corpo = excecao.getResponse();
      if (typeof corpo === 'object' && corpo !== null) {
        const {
          mensagem: m,
          message,
          statusCode: _s,
          error: _e,
          ...resto
        } = corpo as { mensagem?: string; message?: string; statusCode?: number; error?: string; [campo: string]: unknown };
        mensagem = m ?? message ?? excecao.message;
        extras = resto;
      } else {
        mensagem = String(corpo);
      }
    }

    if (statusCode >= 500) {
      const stack = (excecao as Error)?.stack ?? String(excecao);
      this.logger.error(`Erro inesperado: ${(excecao as Error)?.message ?? String(excecao)}`, stack);
    } else {
      this.logger.warn(`Erro de cliente [${statusCode}]: ${mensagem}`);
    }

    // Ids públicos: os ids dos extras do erro saem cifrados, menos na rota com @SemCifraIds() (marca `false`). Sem marca,
    // o erro veio antes do interceptor (ex.: no AuthInterceptor): cifra sem ignorar nada.
    const marca = requisicao?.[IDS_PUBLICOS_REQUISICAO] as ReadonlySet<string> | false | undefined;
    if (marca !== false) extras = this.cifra.cifrarSaida(extras, marca ?? new Set<string>());

    resposta.status(statusCode).send({ dados: [], mensagem, ...extras });
  }
}
