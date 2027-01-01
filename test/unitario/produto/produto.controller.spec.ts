import { ProdutoService } from '@modules/produto/business/service/produto.service';
import { ProdutoController } from '@modules/produto/controller/produto.controller';
import { ProdutoRequest } from '@modules/produto/controller/request/produto.request';
import { mockDe, testarRepasses } from '../../util/mock';

/**
 * ProdutoController: sem regra. Recebe o Request já validado, chama o service e devolve o Retorno dele (com a mensagem
 * do serviço, ex.: "Produto cadastrado."). Nos testes os ids são números: a cifra é do interceptor, que aqui não roda.
 */
describe('ProdutoController', () => {
  const corpo: ProdutoRequest = { codigo: 'CAN-001', nome: 'Caneca', descricao: null, preco: 39.9 };

  testarRepasses(
    'cada rota repassa ao service e devolve o que ele devolveu',
    () => {
      const service = mockDe<ProdutoService>();
      return { service: new ProdutoController(service as never), alvo: service };
    },
    [
      ['listar', [{ busca: 'caneca', pagina: 1, limite: 10 }]],
      ['buscar', [7]],
      ['criar', [corpo]],
      ['atualizar', [7, corpo]],
      ['alterarSituacao', [7, { situacao: 'INATIVO' }]],
      ['excluir', [7]],
    ],
  );

  it('a mensagem do serviço chega ao front como veio', async () => {
    const service = mockDe<ProdutoService>();
    service.excluir.mockResolvedValue({ dados: [], paginacao: {}, mensagem: 'Produto excluído.' });

    await expect(new ProdutoController(service as never).excluir(7)).resolves.toMatchObject({ dados: [], mensagem: 'Produto excluído.' });
  });

  it('o erro do service (404, 409, 503...) sobe para o filtro global', async () => {
    const service = mockDe<ProdutoService>();
    const erro = Object.assign(new Error('Produto não encontrado.'), { status: 404 });
    service.buscar.mockRejectedValue(erro);

    await expect(new ProdutoController(service as never).buscar(7)).rejects.toBe(erro);
  });
});
