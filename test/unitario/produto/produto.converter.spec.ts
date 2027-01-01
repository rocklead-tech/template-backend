import { paraProdutoResponse, paraRetornoProduto } from '@modules/produto/business/converter/produto.converter';
import { ProdutoResponse } from '@modules/produto/controller/response/produto.response';
import { Retorno } from '@shared/utils/retorno';

const produtoDe = (extra: Partial<ProdutoResponse> = {}): ProdutoResponse => ({
  id: 1,
  codigo: 'CAN-001',
  nome: 'Caneca',
  descricao: null,
  preco: 39.9,
  situacao: 'ATIVO',
  criadoEm: '2026-12-31T12:00:00.000Z',
  atualizadoEm: '2026-12-31T12:00:00.000Z',
  ...extra,
});

/** produto.converter: só os campos do contrato com o front passam; o envelope do serviço é mantido. */
describe('produto.converter', () => {
  describe('paraProdutoResponse', () => {
    it('copia os campos do contrato', () => {
      const produto = produtoDe({ descricao: 'Azul', preco: 10 });

      expect(paraProdutoResponse(produto)).toEqual(produto);
    });

    it('campo novo do serviço não vaza para o front sem passar por aqui', () => {
      const doServico = { ...produtoDe(), aplicativoId: 5, excluidoEm: null } as ProdutoResponse;

      expect(Object.keys(paraProdutoResponse(doServico)).sort()).toEqual(
        ['atualizadoEm', 'codigo', 'criadoEm', 'descricao', 'id', 'nome', 'preco', 'situacao'].sort(),
      );
    });
  });

  describe('paraRetornoProduto', () => {
    it('mantém a paginação e a mensagem do serviço e converte cada item', () => {
      const paginacao = { pagina: 2, limite: 1, total: 3, totalPaginas: 3 };
      const itemComCampoAMais = { ...produtoDe(), extra: 'x' } as ProdutoResponse;
      const doServico: Retorno<ProdutoResponse> = { dados: [itemComCampoAMais], paginacao, mensagem: 'ok' };

      expect(paraRetornoProduto(doServico)).toEqual({ dados: [produtoDe()], paginacao, mensagem: 'ok' });
    });

    it('sem paginação nem mensagem no serviço: paginação {} e mensagem "" (o envelope sai sempre completo)', () => {
      const incompleto = { dados: [] } as unknown as Retorno<ProdutoResponse>;

      expect(paraRetornoProduto(incompleto)).toEqual({ dados: [], paginacao: {}, mensagem: '' });
    });
  });
});
