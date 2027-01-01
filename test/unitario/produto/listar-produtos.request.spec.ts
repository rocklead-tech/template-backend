import { ListarProdutosRequest } from '@modules/produto/controller/request/listar-produtos.request';
import { mensagensDe, validar } from '../../util/validacao';

/** ListarProdutosRequest (query do GET /produtos): tudo opcional; quem aplica os padrões (página 1, 10 por página) é o serviço. */
describe('ListarProdutosRequest', () => {
  const erros = (query: Record<string, unknown>) => mensagensDe(ListarProdutosRequest, query, 'query');

  it('sem nenhum filtro: passa vazio (os padrões são do serviço)', async () => {
    await expect(validar(ListarProdutosRequest, {}, 'query')).resolves.toEqual({});
  });

  it('página e limite chegam como texto na query e viram número', async () => {
    await expect(validar(ListarProdutosRequest, { pagina: '2', limite: '25' }, 'query')).resolves.toEqual({ pagina: 2, limite: 25 });
  });

  it('parâmetro desconhecido é descartado', async () => {
    await expect(validar(ListarProdutosRequest, { ordem: 'preco' }, 'query')).resolves.toEqual({});
  });

  describe('busca: nome ou código, até 120 caracteres', () => {
    it('tira os espaços das pontas', async () => {
      await expect(validar(ListarProdutosRequest, { busca: '  caneca ' }, 'query')).resolves.toEqual({ busca: 'caneca' });
    });

    it('120 caracteres passa; 121 não', async () => {
      expect(await erros({ busca: 'b'.repeat(120) })).toEqual([]);
      expect(await erros({ busca: 'b'.repeat(121) })).toEqual(['A busca tem no máximo 120 caracteres.']);
    });
  });

  describe('situação', () => {
    it.each(['ATIVO', 'INATIVO'])('%p passa', async (situacao) => {
      expect(await erros({ situacao })).toEqual([]);
    });

    it('outro valor: recusado', async () => {
      expect(await erros({ situacao: 'TODOS' })).toEqual(['A situação é ATIVO ou INATIVO.']);
    });
  });

  describe('página: inteiro a partir de 1', () => {
    it.each(['1', '999'])('%p passa', async (pagina) => {
      expect(await erros({ pagina })).toEqual([]);
    });

    it.each(['0', '-1', '1.5', 'abc'])('%p: recusada', async (pagina) => {
      expect((await erros({ pagina })).length).toBeGreaterThan(0);
    });
  });

  describe('limite: inteiro de 1 a 100', () => {
    it.each(['1', '100'])('%p passa', async (limite) => {
      expect(await erros({ limite })).toEqual([]);
    });

    it.each(['0', '101', '2.5', 'dez'])('%p: recusado', async (limite) => {
      expect((await erros({ limite })).length).toBeGreaterThan(0);
    });
  });
});
