import { ProdutoAdapter } from '@modules/produto/business/adapter/produto.adapter';
import { AlterarSituacaoProdutoRequest } from '@modules/produto/controller/request/alterar-situacao-produto.request';
import { ListarProdutosRequest } from '@modules/produto/controller/request/listar-produtos.request';
import { ProdutoRequest } from '@modules/produto/controller/request/produto.request';
import { ServicoHttp } from '@shared/business/adapter/servico-http';
import { mockDe, Mockado } from '../../util/mock';

/**
 * ProdutoAdapter: só traduz cada operação numa chamada ao servico-template (método, rota, query e corpo). Endereço,
 * chave, timeout e erros são do ServicoHttp do shared, que aqui é mockado.
 */
describe('ProdutoAdapter', () => {
  let http: Mockado<ServicoHttp>;
  let adapter: ProdutoAdapter;

  const filtro: ListarProdutosRequest = { busca: 'caneca', situacao: 'ATIVO', pagina: 2, limite: 20 };
  const produto: ProdutoRequest = { codigo: 'CAN-001', nome: 'Caneca', descricao: null, preco: 39.9 };
  const situacao: AlterarSituacaoProdutoRequest = { situacao: 'INATIVO' };

  beforeEach(() => {
    http = mockDe<ServicoHttp>();
    adapter = new ProdutoAdapter(http as never);
  });

  it('todas as chamadas vão ao servico-template, com o endereço, a chave e o 503 dele', async () => {
    await adapter.buscar(1);

    expect(http.chamar).toHaveBeenCalledWith(
      {
        nome: 'servico-template',
        parametroUrl: 'SERVICO_TEMPLATE_URL',
        variavelChave: 'SERVICO_TEMPLATE_API_KEY',
        codigoIndisponivel: 'SERVICO_TEMPLATE_INDISPONIVEL',
        mensagemIndisponivel: 'O serviço de produtos não respondeu. Tente de novo em instantes.',
      },
      expect.anything(),
    );
  });

  it.each([
    ['listar', () => adapter.listar(filtro), { metodo: 'GET', rota: '/api/produtos', query: filtro }],
    ['buscar', () => adapter.buscar(7), { metodo: 'GET', rota: '/api/produtos/7' }],
    ['criar', () => adapter.criar(produto), { metodo: 'POST', rota: '/api/produtos', corpo: produto }],
    ['atualizar', () => adapter.atualizar(7, produto), { metodo: 'PUT', rota: '/api/produtos/7', corpo: produto }],
    ['alterarSituacao', () => adapter.alterarSituacao(7, situacao), { metodo: 'PATCH', rota: '/api/produtos/7/situacao', corpo: situacao }],
    ['excluir', () => adapter.excluir(7), { metodo: 'DELETE', rota: '/api/produtos/7' }],
  ])('%s: método, rota e dados da chamada', async (_operacao, chamar, requisicao) => {
    await chamar();

    expect(http.chamar).toHaveBeenCalledTimes(1);
    expect(http.chamar).toHaveBeenCalledWith(expect.objectContaining({ nome: 'servico-template' }), requisicao);
  });

  it('devolve o Retorno do serviço sem mexer (quem converte é o service)', async () => {
    const retorno = { dados: [], paginacao: {}, mensagem: 'Produto excluído.' };
    http.chamar.mockResolvedValue(retorno);

    await expect(adapter.excluir(7)).resolves.toBe(retorno);
  });

  it('o erro do serviço (já traduzido pelo ServicoHttp) sobe como veio', async () => {
    const erro = Object.assign(new Error('Produto não encontrado.'), { status: 404 });
    http.chamar.mockRejectedValue(erro);

    await expect(adapter.buscar(7)).rejects.toBe(erro);
  });
});
