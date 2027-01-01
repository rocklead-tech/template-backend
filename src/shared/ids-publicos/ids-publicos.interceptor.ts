/**
 * Ids públicos (arquivo idêntico em todo BFF de aplicativo; regras: skill `arquitetura-backend`, seção 5.1, do claude-sdd).
 *
 * Antes do controller: decifra os campos de id de params, query e corpo (texto público → número). Os pipes e o DTO
 * rodam depois, então o controller segue recebendo `id: number` (`ParseIntPipe`, `@IsInt()`).
 * Depois do controller: cifra os campos de id da resposta (número → texto público).
 * Fora: rotas com `@SemCifraIds()`, contexto que não é HTTP e resposta que não é objeto (stream, arquivo, texto).
 * O SSE escreve direto no `reply.raw` e não passa aqui: cifre o evento com `CifraIds.cifrarSaida` ao escrever.
 */
import { CallHandler, ExecutionContext, Inject, Injectable, NestInterceptor, StreamableFile } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, map } from 'rxjs';
import { CIFRA_IDS, CifraIds, IDS_PUBLICOS_REQUISICAO } from './cifra-ids';
import { SEM_CIFRA_IDS } from './sem-cifra-ids.decorator';

@Injectable()
export class IdsPublicosInterceptor implements NestInterceptor {
  constructor(
    @Inject(CIFRA_IDS) private readonly cifra: CifraIds,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const regra = this.reflector.getAllAndOverride<string[] | true | undefined>(SEM_CIFRA_IDS, [context.getHandler(), context.getClass()]);
    const request = context.switchToHttp().getRequest<Record<string, unknown>>();
    if (regra === true) {
      request[IDS_PUBLICOS_REQUISICAO] = false;
      return next.handle();
    }
    const ignorar: ReadonlySet<string> = new Set(regra ?? []);

    request[IDS_PUBLICOS_REQUISICAO] = ignorar;
    this.cifra.decifrarEntrada(request.params, ignorar);
    this.cifra.decifrarEntrada(request.query, ignorar);
    this.cifra.decifrarEntrada(request.body, ignorar);

    return next.handle().pipe(
      map((resposta) =>
        resposta === null || typeof resposta !== 'object' || resposta instanceof StreamableFile || Buffer.isBuffer(resposta)
          ? resposta
          : this.cifra.cifrarSaida(resposta, ignorar),
      ),
    );
  }
}
