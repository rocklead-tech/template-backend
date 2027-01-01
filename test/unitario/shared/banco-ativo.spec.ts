import { bancoAtivo } from '@shared/database/banco-ativo';

/** O banco é opcional: só `BANCO_ATIVO=true` liga (o padrão do template é sem banco). */
describe('bancoAtivo', () => {
  const original = process.env.BANCO_ATIVO;
  afterEach(() => {
    if (original === undefined) delete process.env.BANCO_ATIVO;
    else process.env.BANCO_ATIVO = original;
  });

  it('"true": ligado', () => {
    process.env.BANCO_ATIVO = 'true';

    expect(bancoAtivo()).toBe(true);
  });

  it('sem a variável: desligado', () => {
    delete process.env.BANCO_ATIVO;

    expect(bancoAtivo()).toBe(false);
  });

  it.each(['false', '', 'TRUE', '1', 'sim'])('%p: desligado (só o texto exato "true" liga, o mesmo que o Joi aceita)', (valor) => {
    process.env.BANCO_ATIVO = valor;

    expect(bancoAtivo()).toBe(false);
  });
});
