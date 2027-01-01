import { ConfigService } from '@nestjs/config';
import { TypeOrmModule, TypeOrmModuleAsyncOptions } from '@nestjs/typeorm';
import { TransacaoRepository } from '@shared/business/repository/transacao.repository';
import { BancoModule } from '@shared/database/banco.module';
import { conectarNoSchema } from '@shared/database/schema-banco';
import { mockDe } from '../../util/mock';

/**
 * BancoModule.registrar(): tudo o que depende do banco, ligado só com BANCO_ATIVO=true. Aqui nada conecta: confere-se a
 * configuração que o TypeORM vai receber.
 */
describe('BancoModule.registrar', () => {
  /** Registra o módulo e devolve as opções entregues ao TypeOrmModule.forRootAsync. */
  function registrar() {
    const forRootAsync = jest.spyOn(TypeOrmModule, 'forRootAsync');
    const modulo = BancoModule.registrar();
    const opcoes: TypeOrmModuleAsyncOptions = forRootAsync.mock.calls[0][0];
    return { modulo, opcoes };
  }

  /** Executa a fábrica de opções com estas variáveis de ambiente. */
  function opcoesCom(ambiente: Record<string, unknown>) {
    const config = mockDe<ConfigService>();
    config.get.mockImplementation((chave: string) => ambiente[chave]);
    return registrar().opcoes.useFactory!(config) as Record<string, unknown>;
  }

  const BANCO = {
    DB_HOST: 'localhost',
    DB_PORT: 5451,
    DB_USER: 'postgres',
    DB_PASS: 'senha',
    DB_NAME: 'backend_template',
    DB_SCHEMA: 'rocklead_template',
  };

  it('exporta o TransacaoRepository (o único jeito de um service abrir transação)', () => {
    const { modulo } = registrar();

    expect(modulo.module).toBe(BancoModule);
    expect(modulo.providers).toEqual([TransacaoRepository]);
    expect(modulo.exports).toEqual([TransacaoRepository]);
  });

  it('a conexão sai das DB_* e o schema fica fixo (também no search_path de cada conexão)', () => {
    expect(opcoesCom(BANCO)).toMatchObject({
      type: 'postgres',
      host: 'localhost',
      port: 5451,
      username: 'postgres',
      password: 'senha',
      database: 'backend_template',
      schema: 'rocklead_template',
      extra: { options: '-c search_path=rocklead_template' },
    });
  });

  it('nunca sincroniza nem roda migration sozinho; as entidades vêm do forFeature de cada módulo', () => {
    const opcoes = opcoesCom(BANCO);

    expect(opcoes).toMatchObject({ synchronize: false, migrationsRun: false, autoLoadEntities: true });
    expect(opcoes.migrations).toEqual([expect.stringMatching(/[\\/]database[\\/]migrations[\\/]\*\.\{ts,js\}$/)]);
  });

  it('DB_SCHEMA inválido impede a subida (o nome vai no SQL)', () => {
    expect(() => opcoesCom({ ...BANCO, DB_SCHEMA: 'Rocklead-Template' })).toThrow('DB_SCHEMA inválido');
  });

  it.each([
    ['development', { logging: true, ssl: false }],
    ['production', { logging: false, ssl: { rejectUnauthorized: false } }],
    ['test', { logging: false, ssl: false }],
  ])('NODE_ENV=%s: log de SQL só em desenvolvimento e SSL só em produção', (ambiente, esperado) => {
    expect(opcoesCom({ ...BANCO, NODE_ENV: ambiente })).toMatchObject(esperado);
  });

  it('ao conectar, garante o schema e confere as migrations antes de qualquer uso (conectarNoSchema)', () => {
    const { opcoes } = registrar();

    expect(opcoes.dataSourceFactory).toBe(conectarNoSchema);
  });
});
