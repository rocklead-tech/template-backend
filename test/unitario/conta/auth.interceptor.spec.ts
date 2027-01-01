import { CallHandler, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthInterceptor } from '@modules/conta/interceptor/auth.interceptor';
import { Admin } from '@shared/decorator/admin.decorator';
import { Publico } from '@shared/decorator/publico.decorator';
import { SessaoOpcional } from '@shared/decorator/sessao-opcional.decorator';
import { SessaoService } from '@modules/conta/business/service/sessao.service';
import { AutenticacaoAdapter } from '@shared/business/adapter/autenticacao.adapter';
import { SessaoServerService } from '@shared/business/service/sessao-server.service';
import { mockDe, erro, Mockado } from '../../util/mock';
import { payloadDe, sessaoDe } from '../../util/fabrica';

class Rotas {
  @Publico()
  aberta() {
    return 1;
  }

  @Publico()
  @SessaoOpcional()
  opcional() {
    return 1;
  }

  logada() {
    return 1;
  }

  @Admin()
  restrita() {
    return 1;
  }
}

@Publico()
class ControllerPublico {
  qualquer() {
    return 1;
  }
}

describe('AuthInterceptor (toda rota exige login, menos as @Publico())', () => {
  let autenticacao: Mockado<AutenticacaoAdapter>;
  let store: Mockado<SessaoServerService>;
  let sessoes: Mockado<SessaoService>;
  let interceptor: AuthInterceptor;
  const proximo: CallHandler = { handle: jest.fn(() => 'seguiu' as never) };

  function contexto(rota: keyof Rotas | 'controllerPublico', authorization?: string) {
    const request: Record<string, unknown> = { headers: { authorization } };
    const alvo = rota === 'controllerPublico' ? ControllerPublico : Rotas;
    const metodo = rota === 'controllerPublico' ? ControllerPublico.prototype.qualquer : Rotas.prototype[rota];
    const ctx = {
      getHandler: () => metodo,
      getClass: () => alvo,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return { ctx, request };
  }

  beforeEach(() => {
    autenticacao = mockDe<AutenticacaoAdapter>();
    store = mockDe<SessaoServerService>();
    sessoes = mockDe<SessaoService>();
    interceptor = new AuthInterceptor(autenticacao as never, store as never, sessoes as never, new Reflector());
    autenticacao.validarToken.mockResolvedValue(payloadDe());
  });

  it('rota @Publico() passa direto, sem conferir token', async () => {
    const { ctx } = contexto('aberta');
    await expect(interceptor.intercept(ctx, proximo)).resolves.toBe('seguiu');
    expect(autenticacao.validarToken).not.toHaveBeenCalled();
  });

  it('@Publico() no controller inteiro também vale', async () => {
    const { ctx } = contexto('controllerPublico');
    await expect(interceptor.intercept(ctx, proximo)).resolves.toBe('seguiu');
    expect(autenticacao.validarToken).not.toHaveBeenCalled();
  });

  describe('sem Authorization: Bearer <token>', () => {
    it.each([[undefined], [''], ['Basic abc'], ['Bearer'], ['Bearer   ']])('cabeçalho %p: 401 "Token ausente."', async (cabecalho) => {
      const { ctx } = contexto('logada', cabecalho);
      await expect(interceptor.intercept(ctx, proximo)).rejects.toMatchObject(erro('Token ausente.', 401));
      expect(autenticacao.validarToken).not.toHaveBeenCalled();
    });
  });

  describe('token inválido ou servico-autenticacao fora do ar', () => {
    it('o erro do adapter (401 ou 503) sobe como está e nada é gravado na requisição', async () => {
      autenticacao.validarToken.mockRejectedValue(Object.assign(new Error('x'), { status: 401 }));
      const { ctx, request } = contexto('logada', 'Bearer tok');
      await expect(interceptor.intercept(ctx, proximo)).rejects.toMatchObject({ status: 401 });
      expect(request.usuario).toBeUndefined();
      expect(request.sessao).toBeUndefined();
    });
  });

  describe('sessão do usuário', () => {
    it('com sessão no store, usa a sessão e não inicia outra', async () => {
      const sessao = sessaoDe();
      store.obter.mockReturnValue(sessao);
      const { ctx, request } = contexto('logada', 'Bearer tok');
      await expect(interceptor.intercept(ctx, proximo)).resolves.toBe('seguiu');
      expect(autenticacao.validarToken).toHaveBeenCalledWith('tok');
      expect(store.obter).toHaveBeenCalledWith('sub-1');
      expect(sessoes.iniciar).not.toHaveBeenCalled();
      expect(request.sessao).toBe(sessao);
      expect(request.usuario).toMatchObject({ sub: 'sub-1' });
    });

    it('sem sessão no store, inicia com o payload do token', async () => {
      const sessao = sessaoDe({ sub: 'sub-4' });
      store.obter.mockReturnValue(null);
      sessoes.iniciar.mockReturnValue(sessao);
      const { ctx, request } = contexto('logada', 'bearer tok');
      await interceptor.intercept(ctx, proximo);
      expect(sessoes.iniciar).toHaveBeenCalledWith(expect.objectContaining({ sub: 'sub-1' }));
      expect(request.sessao).toBe(sessao);
    });
  });

  describe('rota @Admin()', () => {
    it('sem o perfil ADMIN: 403 "Acesso exclusivo para administradores." e não cria sessão', async () => {
      const { ctx } = contexto('restrita', 'Bearer tok');
      await expect(interceptor.intercept(ctx, proximo)).rejects.toMatchObject(erro('Acesso exclusivo para administradores.', 403));
      expect(sessoes.iniciar).not.toHaveBeenCalled();
    });

    it('token sem a lista de perfis também é 403', async () => {
      autenticacao.validarToken.mockResolvedValue(payloadDe({ perfis: undefined as never }));
      const { ctx } = contexto('restrita', 'Bearer tok');
      await expect(interceptor.intercept(ctx, proximo)).rejects.toMatchObject({ status: 403 });
    });

    it('com o perfil ADMIN: passa', async () => {
      autenticacao.validarToken.mockResolvedValue(payloadDe({ perfis: ['ADMIN'] }));
      store.obter.mockReturnValue(sessaoDe({ admin: true }));
      const { ctx } = contexto('restrita', 'Bearer tok');
      await expect(interceptor.intercept(ctx, proximo)).resolves.toBe('seguiu');
    });
  });

  describe('erro ao montar a sessão', () => {
    it('o erro sobe e a requisição não segue', async () => {
      store.obter.mockReturnValue(null);
      sessoes.iniciar.mockImplementation(() => {
        throw Object.assign(new Error('x'), { status: 403 });
      });
      const { ctx } = contexto('logada', 'Bearer tok');
      await expect(interceptor.intercept(ctx, proximo)).rejects.toMatchObject({ status: 403 });
      expect(proximo.handle).not.toHaveBeenCalled();
    });
  });

  describe('@Publico() com @SessaoOpcional(): sessão anexada se houver token válido', () => {
    it('com token válido e sessão no store: anexa usuario e sessao e segue', async () => {
      const sessao = sessaoDe();
      store.obter.mockReturnValue(sessao);
      const { ctx, request } = contexto('opcional', 'Bearer tok');
      await expect(interceptor.intercept(ctx, proximo)).resolves.toBe('seguiu');
      expect(autenticacao.validarToken).toHaveBeenCalledWith('tok');
      expect(sessoes.iniciar).not.toHaveBeenCalled();
      expect(request.sessao).toBe(sessao);
      expect(request.usuario).toMatchObject({ sub: 'sub-1' });
    });

    it('com token válido e sem sessão no store: inicia a sessão com o payload', async () => {
      const sessao = sessaoDe({ sub: 'sub-4' });
      store.obter.mockReturnValue(null);
      sessoes.iniciar.mockReturnValue(sessao);
      const { ctx, request } = contexto('opcional', 'Bearer tok');
      await expect(interceptor.intercept(ctx, proximo)).resolves.toBe('seguiu');
      expect(sessoes.iniciar).toHaveBeenCalledWith(expect.objectContaining({ sub: 'sub-1' }));
      expect(request.sessao).toBe(sessao);
    });

    it.each([[undefined], [''], ['Basic abc'], ['Bearer']])(
      'sem token (cabeçalho %p): segue anônima, sem conferir nada',
      async (cabecalho) => {
        const { ctx, request } = contexto('opcional', cabecalho);
        await expect(interceptor.intercept(ctx, proximo)).resolves.toBe('seguiu');
        expect(autenticacao.validarToken).not.toHaveBeenCalled();
        expect(request.usuario).toBeUndefined();
        expect(request.sessao).toBeUndefined();
      },
    );

    it('token inválido (401): segue anônima, sem erro e sem nada na requisição', async () => {
      autenticacao.validarToken.mockRejectedValue(Object.assign(new Error('x'), { status: 401 }));
      const { ctx, request } = contexto('opcional', 'Bearer ruim');
      await expect(interceptor.intercept(ctx, proximo)).resolves.toBe('seguiu');
      expect(request.usuario).toBeUndefined();
      expect(request.sessao).toBeUndefined();
    });

    it('auth fora do ar (503): segue anônima, sem erro', async () => {
      autenticacao.validarToken.mockRejectedValue(Object.assign(new Error('x'), { status: 503 }));
      const { ctx, request } = contexto('opcional', 'Bearer tok');
      await expect(interceptor.intercept(ctx, proximo)).resolves.toBe('seguiu');
      expect(request.sessao).toBeUndefined();
    });

    it('erro ao iniciar a sessão: segue anônima e não deixa o payload na requisição', async () => {
      store.obter.mockReturnValue(null);
      sessoes.iniciar.mockImplementation(() => {
        throw Object.assign(new Error('x'), { status: 403 });
      });
      const { ctx, request } = contexto('opcional', 'Bearer tok');
      await expect(interceptor.intercept(ctx, proximo)).resolves.toBe('seguiu');
      expect(request.usuario).toBeUndefined();
      expect(request.sessao).toBeUndefined();
    });

    it('@Publico() sem @SessaoOpcional() continua sem chamar validarToken, mesmo com token', async () => {
      const { ctx, request } = contexto('aberta', 'Bearer tok');
      await expect(interceptor.intercept(ctx, proximo)).resolves.toBe('seguiu');
      expect(autenticacao.validarToken).not.toHaveBeenCalled();
      expect(request.sessao).toBeUndefined();
    });
  });
});
