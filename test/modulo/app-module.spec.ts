import { APP_INTERCEPTOR } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';

// Variáveis que o Joi do AppModule exige (valores fictícios: nada conecta). Sem banco, o padrão do template.
Object.assign(process.env, {
  BANCO_ATIVO: 'false',
  SERVICO_AUTENTICACAO_APP_ID: 'x',
  ID_PUBLICO_CHAVE: '0123456789abcdef'.repeat(4),
});

import { AppModule } from '../../src/app.module';
import { ContaModule } from '@modules/conta/conta.module';
import { AuthInterceptor } from '@modules/conta/interceptor/auth.interceptor';
import { AutenticacaoAdapter } from '@shared/business/adapter/autenticacao.adapter';
import { ServicoHttp } from '@shared/business/adapter/servico-http';
import { EventosDominioService } from '@shared/business/service/eventos-dominio.service';
import { SessaoServerService } from '@shared/business/service/sessao-server.service';
import { VariaveisAmbienteService } from '@shared/business/service/variaveis-ambiente.service';
import { GlobalExceptionFilter } from '@shared/exception/global.exception-filter';
import { CIFRA_IDS, CifraIds } from '@shared/ids-publicos/cifra-ids';
import { IdsPublicosInterceptor } from '@shared/ids-publicos/ids-publicos.interceptor';
import { SharedModule } from '@shared/shared.module';

/**
 * "O módulo sobe": o AppModule resolve a injeção de dependências de todos os providers e controllers antes do deploy.
 * Também confere a fronteira (.claude/rules/monolito-modular.md). Não cita nenhum módulo de assunto pelo nome: a lista
 * vem do próprio AppModule, então vale para qualquer módulo novo.
 */
describe('AppModule', () => {
  it('sobe sem banco: o shared e a cifra de ids resolvem', async () => {
    const app = await Test.createTestingModule({ imports: [AppModule] }).compile();

    for (const compartilhado of [VariaveisAmbienteService, EventosDominioService, SessaoServerService, AutenticacaoAdapter, ServicoHttp]) {
      expect(app.get(compartilhado, { strict: false })).toBeDefined();
    }
    const cifra = app.get<CifraIds>(CIFRA_IDS, { strict: false });
    expect(cifra.decifrar(cifra.cifrar(12))).toBe(12);
    await app.close();
  }, 120_000);

  it('o conta registra o interceptor de ids públicos logo depois do AuthInterceptor (401/403 antes do 400 de id)', () => {
    const providers = Reflect.getMetadata('providers', ContaModule) as { provide?: unknown; useClass?: unknown }[];
    const interceptors = providers.filter((p) => p.provide === APP_INTERCEPTOR).map((p) => p.useClass);
    const posicaoAuth = interceptors.indexOf(AuthInterceptor);
    expect(posicaoAuth).toBeGreaterThanOrEqual(0);
    expect(interceptors[posicaoAuth + 1]).toBe(IdsPublicosInterceptor);
  });

  it('cada módulo exporta nada ou só Facades', () => {
    const importados = Reflect.getMetadata('imports', AppModule) as { name?: string }[];
    const modulos = importados.filter((m) => typeof m === 'function' && m !== SharedModule && m.name?.endsWith('Module'));
    expect(modulos).toContain(ContaModule);
    for (const modulo of modulos) {
      // Módulos de infraestrutura (Terminus etc.) não são de src/modules: só conferimos os que declaram `exports`.
      const exportados = (Reflect.getMetadata('exports', modulo) as { name: string }[] | undefined) ?? [];
      if (modulo.name === 'TerminusModule') continue;
      expect(exportados.filter((e) => !e.name.endsWith('Facade'))).toEqual([]);
    }
  });

  describe('com a app real (HTTP, sem banco: o serviço de login é simulado)', () => {
    let app: NestFastifyApplication;

    beforeAll(async () => {
      const modulo = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(AutenticacaoAdapter)
        .useValue({ validarToken: async () => ({ sub: '12', nome: 'Ana', perfis: ['CLIENTE'], provedor: 'GOOGLE', exp: 4_000_000_000 }) })
        .compile();
      app = modulo.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
      app.useGlobalFilters(new GlobalExceptionFilter(app.get(CIFRA_IDS)));
      await app.init();
      await app.getHttpAdapter().getInstance().ready();
    }, 120_000);

    afterAll(async () => {
      await app.close();
    });

    it('GET /health: 200 sem banco', async () => {
      const r = await app.inject({ method: 'GET', url: '/health' });
      expect(r.statusCode).toBe(200);
      expect(r.json()).toMatchObject({ status: 'ok', details: {} });
    });

    it('rota autenticada sem token: 401', async () => {
      const r = await app.inject({ method: 'GET', url: '/autenticacao/logado' });
      expect(r.statusCode).toBe(401);
    });

    it('com token: a sessão sai com o id do usuário cifrado', async () => {
      const r = await app.inject({ method: 'GET', url: '/autenticacao/logado', headers: { authorization: 'Bearer token-teste' } });
      expect(r.statusCode).toBe(200);
      const id = r.json().dados[0].usuario.id as string;
      expect(app.get<CifraIds>(CIFRA_IDS, { strict: false }).decifrar(id)).toBe(12);
    });
  });
});
