import { Retorno } from '@shared/utils/retorno';
import { ProdutoResponse } from '../../controller/response/produto.response';

/** Só os campos do contrato com o front: campo novo do serviço não vaza sem passar por aqui. */
export function paraProdutoResponse(produto: ProdutoResponse): ProdutoResponse {
  return {
    id: produto.id,
    codigo: produto.codigo,
    nome: produto.nome,
    descricao: produto.descricao,
    preco: produto.preco,
    situacao: produto.situacao,
    criadoEm: produto.criadoEm,
    atualizadoEm: produto.atualizadoEm,
  };
}

/** O envelope do serviço (dados, paginação e mensagem) com os itens no formato do front. */
export function paraRetornoProduto(retorno: Retorno<ProdutoResponse>): Retorno<ProdutoResponse> {
  return { dados: retorno.dados.map(paraProdutoResponse), paginacao: retorno.paginacao ?? {}, mensagem: retorno.mensagem ?? '' };
}
