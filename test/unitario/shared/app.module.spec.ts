import type { DynamicModule } from '@nestjs/common';
import type { ObjectSchema } from 'joi';

/**
 * AppModule (raiz do app, testado junto com o shared): a validação do ambiente (Joi) e o banco opcional. O módulo é
 * carregado isolado, com o ConfigModule.forRoot trocado por um falso: assim se lê o schema do Joi sem validar o ambiente
 * real da máquina, e nada sobe nem conecta. Que o app inteiro sobe é o `npm run test:modulo`.
 */

/** Carrega o AppModule com este BANCO_ATIVO e devolve o schema do Joi, os imports e quem montou o banco. */
function carregarAppModule(bancoAtivo: string | undefined) {
  const original = process.env.BANCO_ATIVO;
  if (bancoAtivo === undefined) delete process.env.BANCO_ATIVO;
  else process.env.BANCO_ATIVO = bancoAtivo;
  try {
    let carregado!: { schema: ObjectSchema; imports: unknown[]; BancoModule: unknown; forRootDoTypeOrm: jest.SpyInstance };
    // Registro de módulos próprio: o AppModule lê o BANCO_ATIVO ao ser carregado, e cada chamada carrega de novo.
    jest.isolateModules(() => {
      const { ConfigModule } = jest.requireActual<typeof import('@nestjs/config')>('@nestjs/config');
      const { TypeOrmModule } = jest.requireActual<typeof import('@nestjs/typeorm')>('@nestjs/typeorm');
      const forRoot = jest.spyOn(ConfigModule, 'forRoot').mockReturnValue({ module: class ConfigFalso {} } as never);
      const forRootDoTypeOrm = jest.spyOn(TypeOrmModule, 'forRootAsync');
      const { AppModule } = jest.requireActual<typeof import('../../../src/app.module')>('../../../src/app.module');
      const { BancoModule } = jest.requireActual<typeof import('@shared/database/banco.module')>('@shared/database/banco.module');
      carregado = {
        schema: forRoot.mock.calls[0][0]!.validationSchema as ObjectSchema,
        imports: Reflect.getMetadata('imports', AppModule) as unknown[],
        BancoModule,
        forRootDoTypeOrm,
      };
    });
    return carregado;
  } finally {
    if (original === undefined) delete process.env.BANCO_ATIVO;
    else process.env.BANCO_ATIVO = original;
  }
}

/** O mínimo que o Joi exige sem banco. */
const OBRIGATORIAS = { SERVICO_AUTENTICACAO_APP_ID: '7d3f1c52-9a4e-4b86-8f0d-2c61e5a7b930', ID_PUBLICO_CHAVE: 'ab12'.repeat(16) };
const BANCO = {
  DB_HOST: 'localhost',
  DB_USER: 'postgres',
  DB_PASS: 'postgres',
  DB_NAME: 'backend_template',
  DB_SCHEMA: 'rocklead_template',
};

describe('AppModule', () => {
  describe('banco opcional', () => {
    const temBanco = (c: ReturnType<typeof carregarAppModule>) =>
      c.imports.some((i) => (i as DynamicModule | undefined)?.module === c.BancoModule);

    it('sem BANCO_ATIVO: o BancoModule (TypeORM) não entra e nada tenta conectar', () => {
      const carregado = carregarAppModule(undefined);

      expect(temBanco(carregado)).toBe(false);
      expect(carregado.forRootDoTypeOrm).not.toHaveBeenCalled();
    });

    it('BANCO_ATIVO=false: o mesmo', () => {
      expect(temBanco(carregarAppModule('false'))).toBe(false);
    });

    it('BANCO_ATIVO=true: liga o BancoModule', () => {
      const carregado = carregarAppModule('true');

      expect(temBanco(carregado)).toBe(true);
      expect(carregado.forRootDoTypeOrm).toHaveBeenCalledTimes(1);
    });
  });

  describe('validação do ambiente (Joi)', () => {
    let schema: ObjectSchema;
    beforeAll(() => {
      schema = carregarAppModule(undefined).schema;
    });

    /** Valida como o ConfigModule valida (variáveis a mais são aceitas; junta todos os erros). */
    const validar = (ambiente: Record<string, unknown>) => schema.validate(ambiente, { allowUnknown: true, abortEarly: false });
    const camposComErro = (ambiente: Record<string, unknown>) => (validar(ambiente).error?.details ?? []).map((d) => d.path[0]);

    describe('sem banco (o padrão do template)', () => {
      it('basta o id do aplicativo e a chave dos ids públicos; o resto tem padrão', () => {
        const { error, value } = validar(OBRIGATORIAS);

        expect(error).toBeUndefined();
        expect(value).toMatchObject({ PORT: 3020, BANCO_ATIVO: 'false', DB_PORT: 5451, THROTTLE_TTL_MS: 60000, THROTTLE_LIMIT: 100 });
      });

      it('as DB_* não são exigidas, e vazias também passam (como ficam num .env sem banco)', () => {
        const vazias = { DB_HOST: '', DB_USER: '', DB_PASS: '', DB_NAME: '', DB_SCHEMA: '' };

        expect(validar({ ...OBRIGATORIAS, ...vazias }).error).toBeUndefined();
      });
    });

    describe('sempre obrigatórias', () => {
      it('sem o id do aplicativo ou sem a chave dos ids públicos, o backend não sobe', () => {
        expect(camposComErro({})).toEqual(expect.arrayContaining(['SERVICO_AUTENTICACAO_APP_ID', 'ID_PUBLICO_CHAVE']));
      });

      it.each([
        ['curta (63)', 'a'.repeat(63)],
        ['longa (65)', 'a'.repeat(65)],
        ['com letra fora do hexadecimal', 'g'.repeat(64)],
      ])('ID_PUBLICO_CHAVE %s: recusada (são 64 hexadecimais)', (_caso, chave) => {
        expect(camposComErro({ ...OBRIGATORIAS, ID_PUBLICO_CHAVE: chave })).toEqual(['ID_PUBLICO_CHAVE']);
      });
    });

    it.each(['sim', 'TRUE', '1'])('BANCO_ATIVO=%p: recusado (só "true" ou "false")', (valor) => {
      expect(camposComErro({ ...OBRIGATORIAS, BANCO_ATIVO: valor })).toEqual(['BANCO_ATIVO']);
    });

    describe('com banco (BANCO_ATIVO=true)', () => {
      it('exige DB_HOST, DB_USER, DB_PASS, DB_NAME e DB_SCHEMA', () => {
        expect(camposComErro({ ...OBRIGATORIAS, BANCO_ATIVO: 'true' }).sort()).toEqual([
          'DB_HOST',
          'DB_NAME',
          'DB_PASS',
          'DB_SCHEMA',
          'DB_USER',
        ]);
      });

      it('vazia não vale como preenchida', () => {
        expect(camposComErro({ ...OBRIGATORIAS, ...BANCO, BANCO_ATIVO: 'true', DB_HOST: '' })).toEqual(['DB_HOST']);
      });

      it('com todas: passa', () => {
        expect(validar({ ...OBRIGATORIAS, ...BANCO, BANCO_ATIVO: 'true' }).error).toBeUndefined();
      });

      it.each(['Rocklead', 'rocklead-template', '1schema'])('DB_SCHEMA %p: recusado (minúsculas, números e _)', (schemaBanco) => {
        expect(camposComErro({ ...OBRIGATORIAS, ...BANCO, BANCO_ATIVO: 'true', DB_SCHEMA: schemaBanco })).toEqual(['DB_SCHEMA']);
      });
    });
  });
});
