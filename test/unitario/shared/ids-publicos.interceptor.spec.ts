import { CallHandler, ExecutionContext, StreamableFile } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { lastValueFrom, of } from 'rxjs';
import { CifraIds, IDS_PUBLICOS_REQUISICAO } from '@shared/ids-publicos/cifra-ids';
import { IdsPublicosInterceptor } from '@shared/ids-publicos/ids-publicos.interceptor';
import { SemCifraIds } from '@shared/ids-publicos/sem-cifra-ids.decorator';

const cifra = new CifraIds('1fae5ac1407d0a35a7f23a7c0e1d14e37ca3990b4e89f5ac83448b6787dd717c');

class ControllerComum {
  rota() {}
}

@SemCifraIds()
class ControllerFora {
  rota() {}
}

class ControllerComRotas {
  @SemCifraIds()
  fora() {}

  @SemCifraIds('pagamentoId')
  ignorandoCampo() {}
}

function contexto(handler: () => void, classe: new () => unknown, request: Record<string, unknown>, tipo = 'http'): ExecutionContext {
  return {
    getType: () => tipo,
    getHandler: () => handler,
    getClass: () => classe,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('IdsPublicosInterceptor', () => {
  const interceptor = new IdsPublicosInterceptor(cifra, new Reflector());
  const proximo = (resposta: unknown): CallHandler => ({ handle: jest.fn(() => of(resposta)) });

  it('não mexe em contexto que não é http', async () => {
    const request: Record<string, unknown> = { params: { id: 5 } };
    const next = proximo({ id: 12 });
    const saida = await lastValueFrom(interceptor.intercept(contexto(ControllerComum.prototype.rota, ControllerComum, request, 'rpc'), next));
    expect(saida).toEqual({ id: 12 });
    expect(request.params).toEqual({ id: 5 });
    expect(request[IDS_PUBLICOS_REQUISICAO]).toBeUndefined();
  });

  it.each([
    ['no método', ControllerComRotas.prototype.fora, ControllerComRotas],
    ['na classe', ControllerFora.prototype.rota, ControllerFora],
  ])('@SemCifraIds() %s marca false e não decifra nem cifra', async (_onde, handler, classe) => {
    const request: Record<string, unknown> = { params: { id: 5 }, query: {}, body: {} };
    const saida = await lastValueFrom(interceptor.intercept(contexto(handler, classe, request), proximo({ id: 12 })));
    expect(request[IDS_PUBLICOS_REQUISICAO]).toBe(false);
    expect(request.params).toEqual({ id: 5 });
    expect(saida).toEqual({ id: 12 });
  });

  it("@SemCifraIds('campo') ignora o campo nos dois sentidos e marca o Set", async () => {
    const request: Record<string, unknown> = { params: {}, query: {}, body: { pagamentoId: 999, id: cifra.cifrar(3) } };
    const saida = await lastValueFrom(
      interceptor.intercept(contexto(ControllerComRotas.prototype.ignorandoCampo, ControllerComRotas, request), proximo({ pagamentoId: 999, id: 12 })),
    );
    expect(request[IDS_PUBLICOS_REQUISICAO]).toEqual(new Set(['pagamentoId']));
    expect(request.body).toEqual({ pagamentoId: 999, id: 3 });
    expect(saida).toEqual({ pagamentoId: 999, id: cifra.cifrar(12) });
  });

  it('decifra params, query e corpo antes do handler e marca um Set vazio', async () => {
    const request: Record<string, unknown> = {
      params: { id: cifra.cifrar(1) },
      query: { ids: `${cifra.cifrar(2)},${cifra.cifrar(3)}` },
      body: { autorId: cifra.cifrar(4) },
    };
    const next = proximo({});
    await lastValueFrom(interceptor.intercept(contexto(ControllerComum.prototype.rota, ControllerComum, request), next));
    expect(request.params).toEqual({ id: 1 });
    expect(request.query).toEqual({ ids: '2,3' });
    expect(request.body).toEqual({ autorId: 4 });
    expect(request[IDS_PUBLICOS_REQUISICAO]).toEqual(new Set());
    expect(next.handle).toHaveBeenCalledTimes(1);
  });

  it('número cru no pedido dá 400 ID_INVALIDO e o handler não roda', () => {
    const request: Record<string, unknown> = { params: { id: 5 }, query: {}, body: {} };
    const next = proximo({});
    expect(() => interceptor.intercept(contexto(ControllerComum.prototype.rota, ControllerComum, request), next)).toThrow(
      expect.objectContaining({ response: expect.objectContaining({ code: 'ID_INVALIDO' }) }),
    );
    expect(next.handle).not.toHaveBeenCalled();
  });

  it('cifra a resposta objeto e a lista', async () => {
    const request: Record<string, unknown> = { params: {}, query: {}, body: {} };
    const ctx = contexto(ControllerComum.prototype.rota, ControllerComum, request);
    expect(await lastValueFrom(interceptor.intercept(ctx, proximo({ dados: [{ id: 12 }] })))).toEqual({ dados: [{ id: cifra.cifrar(12) }] });
    expect(await lastValueFrom(interceptor.intercept(ctx, proximo([{ id: 12 }])))).toEqual([{ id: cifra.cifrar(12) }]);
  });

  it('não toca em null, texto, Buffer nem StreamableFile', async () => {
    const request: Record<string, unknown> = { params: {}, query: {}, body: {} };
    const ctx = contexto(ControllerComum.prototype.rota, ControllerComum, request);
    const buffer = Buffer.from('x');
    const arquivo = new StreamableFile(buffer);
    expect(await lastValueFrom(interceptor.intercept(ctx, proximo(null)))).toBeNull();
    expect(await lastValueFrom(interceptor.intercept(ctx, proximo('12')))).toBe('12');
    expect(await lastValueFrom(interceptor.intercept(ctx, proximo(buffer)))).toBe(buffer);
    expect(await lastValueFrom(interceptor.intercept(ctx, proximo(arquivo)))).toBe(arquivo);
  });
});
