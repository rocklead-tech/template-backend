import { HealthCheckService, TypeOrmHealthIndicator } from '@nestjs/terminus';
import { AppController } from '../../../src/app.controller';
import { mockDe, Mockado } from '../../util/mock';

/** Rotas de sistema (raiz do app, testadas junto com o shared): o /health muda com o banco opcional. */
describe('AppController', () => {
  let health: Mockado<HealthCheckService>;
  let db: Mockado<TypeOrmHealthIndicator>;
  let controller: AppController;
  const original = process.env.BANCO_ATIVO;

  beforeEach(() => {
    health = mockDe<HealthCheckService>();
    db = mockDe<TypeOrmHealthIndicator>();
    // O check do Terminus recebe a lista de indicadores: aqui ele só a devolve, para o teste olhar.
    health.check.mockImplementation((indicadores: unknown[]) => indicadores);
    controller = new AppController(health as never, db as never);
  });

  afterEach(() => {
    if (original === undefined) delete process.env.BANCO_ATIVO;
    else process.env.BANCO_ATIVO = original;
  });

  describe('GET /health', () => {
    it('sem banco: confere só o processo (nenhum indicador)', () => {
      delete process.env.BANCO_ATIVO;

      expect(controller.saude()).toEqual([]);
      expect(db.pingCheck).not.toHaveBeenCalled();
    });

    it('com banco: confere também a conexão, com limite de 3 s', async () => {
      process.env.BANCO_ATIVO = 'true';
      db.pingCheck.mockResolvedValue({ banco_de_dados: { status: 'up' } });

      const indicadores = controller.saude() as unknown as (() => Promise<unknown>)[];

      expect(indicadores).toHaveLength(1);
      await expect(indicadores[0]()).resolves.toEqual({ banco_de_dados: { status: 'up' } });
      expect(db.pingCheck).toHaveBeenCalledWith('banco_de_dados', { timeout: 3000 });
    });
  });

  it('GET /: ping da API', () => {
    expect(controller.ping()).toEqual({ dados: [], mensagem: 'Backend Template rodando.' });
  });
});
