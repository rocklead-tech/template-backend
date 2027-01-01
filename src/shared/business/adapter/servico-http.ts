import { Injectable, Logger } from '@nestjs/common';
import { VariaveisAmbienteService } from '../service/variaveis-ambiente.service';
import { BaseException } from '../../exception/base.exception';
import { ServicoIndisponivelException } from '../../exception/servico-indisponivel.exception';
import { Retorno } from '../../utils/retorno';

/** Quem chamar: um `servico-*` do ecossistema. O adapter do módulo declara o destino uma vez. */
export interface DestinoServico {
  /** Nome do serviço, só para o log. */
  nome: string;
  /** Chave do catálogo com o endereço (sem `/api`). */
  parametroUrl: string;
  /** Variável de ambiente com a chave do aplicativo nesse serviço (`X-Api-Key`). */
  variavelChave: string;
  /** `code` e mensagem do 503 quando o serviço não responde. */
  codigoIndisponivel: string;
  mensagemIndisponivel: string;
}

export interface RequisicaoServico {
  metodo: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Caminho a partir da raiz do serviço (ex.: `/api/itens/3`), sem query. */
  rota: string;
  /** Parâmetros da query; os `undefined`, `null` e vazios não vão. */
  query?: object;
  corpo?: object;
}

/** Erros do serviço que são da própria requisição: passam para o front como vieram. */
const STATUS_REPASSADOS = [400, 404, 409, 422];
const TIMEOUT_MS = 5000;

/**
 * Cliente HTTP comum para os `servico-*`: endereço por parâmetro, `X-Api-Key`, timeout de 5 s, JSON no envelope
 * `Retorno` e conversão de erro:
 * - 400, 404, 409 e 422 do serviço passam com o mesmo status, mensagem e `code` (no 400 de validação a `mensagem` é uma
 *   lista de textos, o mesmo formato do 400 deste backend: não converta);
 * - 401/403 (chave errada), 429, 5xx, timeout, falha de rede e resposta fora do formato viram 503 com o `code` do destino.
 * O log tem o status e a rota, nunca a query, o corpo ou a chave.
 */
@Injectable()
export class ServicoHttp {
  private readonly logger = new Logger('shared/ServicoHttp');

  constructor(private readonly variaveis: VariaveisAmbienteService) {}

  async chamar<T>(destino: DestinoServico, requisicao: RequisicaoServico): Promise<Retorno<T>> {
    const { metodo, rota, corpo } = requisicao;
    const base = (this.variaveis.get(destino.parametroUrl) ?? '').replace(/\/+$/, '');
    const headers: Record<string, string> = { 'X-Api-Key': this.variaveis.get(destino.variavelChave) ?? '' };
    if (corpo !== undefined) headers['Content-Type'] = 'application/json';

    let res: Response;
    try {
      res = await fetch(`${base}${rota}${this.query(requisicao.query)}`, {
        method: metodo,
        headers,
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (erro) {
      // Só o tipo do erro (TimeoutError, TypeError...): a mensagem do fetch pode trazer a URL com a query.
      this.logger.error(`${destino.nome} não respondeu em ${metodo} ${rota}: ${(erro as Error).name}`);
      throw this.indisponivel(destino);
    }

    const resposta = await this.ler(res);
    if (res.ok && resposta && Array.isArray(resposta.dados)) return resposta as unknown as Retorno<T>;

    if (STATUS_REPASSADOS.includes(res.status)) {
      this.logger.warn(`${destino.nome} respondeu ${res.status} em ${metodo} ${rota}`);
      throw new BaseException(resposta?.mensagem || 'Não foi possível concluir a operação.', res.status, resposta?.code);
    }

    this.logger.error(`${destino.nome} respondeu ${res.status} em ${metodo} ${rota}`);
    throw this.indisponivel(destino);
  }

  private indisponivel(destino: DestinoServico): ServicoIndisponivelException {
    return new ServicoIndisponivelException(destino.mensagemIndisponivel, destino.codigoIndisponivel);
  }

  private async ler(res: Response): Promise<{ dados?: unknown; mensagem?: string; code?: string } | null> {
    try {
      return (await res.json()) as { dados?: unknown; mensagem?: string; code?: string };
    } catch {
      return null;
    }
  }

  private query(parametros: object | undefined): string {
    const pares = Object.entries(parametros ?? {})
      .filter(([, valor]) => valor !== undefined && valor !== null && valor !== '')
      .map(([chave, valor]) => [chave, String(valor)]);
    return pares.length ? `?${new URLSearchParams(pares).toString()}` : '';
  }
}
