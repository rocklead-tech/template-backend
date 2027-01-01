import { AlterarSituacaoProdutoRequest } from '@modules/produto/controller/request/alterar-situacao-produto.request';
import { mensagensDe } from '../../util/validacao';

/** AlterarSituacaoProdutoRequest (corpo do PATCH /produtos/:id/situacao): só ATIVO ou INATIVO. */
describe('AlterarSituacaoProdutoRequest', () => {
  it.each(['ATIVO', 'INATIVO'])('%p passa', async (situacao) => {
    expect(await mensagensDe(AlterarSituacaoProdutoRequest, { situacao })).toEqual([]);
  });

  it.each([[undefined], [null], ['inativo'], ['EXCLUIDO']])('%p: "A situação é ATIVO ou INATIVO."', async (situacao) => {
    expect(await mensagensDe(AlterarSituacaoProdutoRequest, { situacao })).toEqual(['A situação é ATIVO ou INATIVO.']);
  });
});
