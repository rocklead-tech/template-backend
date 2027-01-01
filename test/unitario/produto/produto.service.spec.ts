import { ProdutoAdapter } from '@modules/produto/business/adapter/produto.adapter';
import { ProdutoService } from '@modules/produto/business/service/produto.service';
import { ProdutoResponse } from '@modules/produto/controller/response/produto.response';
import { mockDe, Mockado } from '../../util/mock';

const produto: ProdutoResponse = {
  id: 1,
  codigo: 'CAN-001',
  nome: 'Caneca',
  descricao: null,
  preco: 39.9,
  situacao: 'ATIVO',
  criadoEm: '2026-12-31T12:00:00.000Z',
  atualizadoEm: '2026-12-31T12:00:00.000Z',
};

/**
 * ProdutoService: service fino (bypass). Sem regra nem cópia: chama o adapter e devolve o Retorno no formato do front.
 * Uma regra que for deste aplicativo entra aqui, antes do adapter, e ganha o teste dos dois lados.
 */
describe('ProdutoService', () => {
  let adapter: Mockado<ProdutoAdapter>;
  let service: ProdutoService;

  beforeEach(() => {
    adapter = mockDe<ProdutoAdapter>();
    service = new ProdutoService(adapter as never);
  });

  describe('cada operação repassa ao adapter com os mesmos argumentos', () => {
    const corpo = { codigo: 'CAN-001', nome: 'Caneca', preco: 39.9 };

    it.each([
      ['listar', [{ busca: 'can', pagina: 1 }]],
      ['buscar', [7]],
      ['criar', [corpo]],
      ['atualizar', [7, corpo]],
      ['alterarSituacao', [7, { situacao: 'INATIVO' }]],
      ['excluir', [7]],
    ] as const)('%s', async (operacao, argumentos) => {
      adapter[operacao].mockResolvedValue({ dados: [produto], paginacao: {}, mensagem: 'ok' });

      await expect((service[operacao] as (...a: unknown[]) => Promise<unknown>)(...argumentos)).resolves.toEqual({
        dados: [produto],
        paginacao: {},
        mensagem: 'ok',
      });
      expect(adapter[operacao]).toHaveBeenCalledWith(...argumentos);
    });
  });

  it('a lista mantém a paginação do serviço', async () => {
    const paginacao = { pagina: 2, limite: 10, total: 11, totalPaginas: 2 };
    adapter.listar.mockResolvedValue({ dados: [produto], paginacao, mensagem: '' });

    await expect(service.listar({ pagina: 2 })).resolves.toMatchObject({ paginacao });
  });

  it('a mensagem do serviço chega ao front (ex.: "Produto cadastrado.")', async () => {
    adapter.criar.mockResolvedValue({ dados: [produto], paginacao: {}, mensagem: 'Produto cadastrado.' });

    await expect(service.criar({ codigo: 'CAN-001', nome: 'Caneca', preco: 39.9 })).resolves.toMatchObject({
      mensagem: 'Produto cadastrado.',
    });
  });

  it('o serviço sem paginação nem mensagem: paginação {} e mensagem ""', async () => {
    adapter.excluir.mockResolvedValue({ dados: [] });

    await expect(service.excluir(7)).resolves.toEqual({ dados: [], paginacao: {}, mensagem: '' });
  });

  it('campo a mais do serviço não chega ao front', async () => {
    adapter.buscar.mockResolvedValue({ dados: [{ ...produto, aplicativoId: 5 }], paginacao: {}, mensagem: '' });

    const retorno = await service.buscar(1);

    expect(retorno.dados[0]).not.toHaveProperty('aplicativoId');
  });

  it('o erro do serviço (404, 409, 503...) sobe como veio', async () => {
    const erro = Object.assign(new Error('Já existe um produto com este código.'), { status: 409 });
    adapter.criar.mockRejectedValue(erro);

    await expect(service.criar({ codigo: 'CAN-001', nome: 'Caneca', preco: 1 })).rejects.toBe(erro);
  });
});
