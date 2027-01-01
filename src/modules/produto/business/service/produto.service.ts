import { Injectable } from '@nestjs/common';
import { Retorno } from '@shared/utils/retorno';
import { ProdutoAdapter } from '../adapter/produto.adapter';
import { paraRetornoProduto } from '../converter/produto.converter';
import { AlterarSituacaoProdutoRequest } from '../../controller/request/alterar-situacao-produto.request';
import { ListarProdutosRequest } from '../../controller/request/listar-produtos.request';
import { ProdutoRequest } from '../../controller/request/produto.request';
import { ProdutoResponse } from '../../controller/response/produto.response';

/**
 * Service fino (bypass): não há regra nem cópia de produto aqui; quem decide é o servico-template. Uma regra que seja
 * deste aplicativo (e não do serviço) entra neste service, antes da chamada ao adapter.
 */
@Injectable()
export class ProdutoService {
  constructor(private readonly produtos: ProdutoAdapter) {}

  async listar(filtro: ListarProdutosRequest): Promise<Retorno<ProdutoResponse>> {
    return paraRetornoProduto(await this.produtos.listar(filtro));
  }

  async buscar(id: number): Promise<Retorno<ProdutoResponse>> {
    return paraRetornoProduto(await this.produtos.buscar(id));
  }

  async criar(dados: ProdutoRequest): Promise<Retorno<ProdutoResponse>> {
    return paraRetornoProduto(await this.produtos.criar(dados));
  }

  async atualizar(id: number, dados: ProdutoRequest): Promise<Retorno<ProdutoResponse>> {
    return paraRetornoProduto(await this.produtos.atualizar(id, dados));
  }

  async alterarSituacao(id: number, dados: AlterarSituacaoProdutoRequest): Promise<Retorno<ProdutoResponse>> {
    return paraRetornoProduto(await this.produtos.alterarSituacao(id, dados));
  }

  async excluir(id: number): Promise<Retorno<ProdutoResponse>> {
    return paraRetornoProduto(await this.produtos.excluir(id));
  }
}
