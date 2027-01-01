import { Injectable } from '@nestjs/common';
import { DestinoServico, ServicoHttp } from '@shared/business/adapter/servico-http';
import { Retorno } from '@shared/utils/retorno';
import { AlterarSituacaoProdutoRequest } from '../../controller/request/alterar-situacao-produto.request';
import { ListarProdutosRequest } from '../../controller/request/listar-produtos.request';
import { ProdutoRequest } from '../../controller/request/produto.request';
import { ProdutoResponse } from '../../controller/response/produto.response';

const SERVICO_TEMPLATE: DestinoServico = {
  nome: 'servico-template',
  parametroUrl: 'SERVICO_TEMPLATE_URL',
  variavelChave: 'SERVICO_TEMPLATE_API_KEY',
  codigoIndisponivel: 'SERVICO_TEMPLATE_INDISPONIVEL',
  mensagemIndisponivel: 'O serviço de produtos não respondeu. Tente de novo em instantes.',
};

const BASE = '/api/produtos';

/** Cliente dos produtos no servico-template (o serviço é do assunto deste módulo). Só converte o contrato. */
@Injectable()
export class ProdutoAdapter {
  constructor(private readonly http: ServicoHttp) {}

  listar(filtro: ListarProdutosRequest): Promise<Retorno<ProdutoResponse>> {
    return this.http.chamar(SERVICO_TEMPLATE, { metodo: 'GET', rota: BASE, query: filtro });
  }

  buscar(id: number): Promise<Retorno<ProdutoResponse>> {
    return this.http.chamar(SERVICO_TEMPLATE, { metodo: 'GET', rota: `${BASE}/${id}` });
  }

  criar(dados: ProdutoRequest): Promise<Retorno<ProdutoResponse>> {
    return this.http.chamar(SERVICO_TEMPLATE, { metodo: 'POST', rota: BASE, corpo: dados });
  }

  atualizar(id: number, dados: ProdutoRequest): Promise<Retorno<ProdutoResponse>> {
    return this.http.chamar(SERVICO_TEMPLATE, { metodo: 'PUT', rota: `${BASE}/${id}`, corpo: dados });
  }

  alterarSituacao(id: number, dados: AlterarSituacaoProdutoRequest): Promise<Retorno<ProdutoResponse>> {
    return this.http.chamar(SERVICO_TEMPLATE, { metodo: 'PATCH', rota: `${BASE}/${id}/situacao`, corpo: dados });
  }

  excluir(id: number): Promise<Retorno<ProdutoResponse>> {
    return this.http.chamar(SERVICO_TEMPLATE, { metodo: 'DELETE', rota: `${BASE}/${id}` });
  }
}
