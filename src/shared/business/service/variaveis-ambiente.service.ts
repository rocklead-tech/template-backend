import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { paraGruposDeParametros, ValorEfetivo } from '../converter/parametro-sistema.converter';
import { GrupoParametrosResponse } from '../../controller/response/parametro-sistema/grupo-parametros.response';
import { normalizarValor, PARAMETROS_POR_CHAVE, validarParametro } from '../../utils/parametros-sistema';

/**
 * **Única porta de leitura das variáveis no código de negócio** (no lugar do `ConfigService`/`process.env`).
 *
 * `get('CHAVE')`, nesta ordem:
 *   1. **ambiente** (painel do servidor, `.env`);
 *   2. **padrão** do catálogo (`utils/parametros-sistema.ts` e os `<modulo>.parametros.ts`).
 * Todo valor passa por `trim`; vazio, só espaço, `undefined`, `null` e os textos "undefined"/"null" viram `null` e
 * seguem para a fonte seguinte. Valor do ambiente fora do formato do catálogo é ignorado (com aviso no log).
 *
 * Não há tabela de parâmetros: o template sobe sem banco. Para mudar um valor, altere o ambiente e reinicie. Ao ligar
 * o banco, a leitura da tabela entra aqui, antes do ambiente (`.claude/docs/ligar-o-banco.md`).
 */
@Injectable()
export class VariaveisAmbienteService {
  private readonly logger = new Logger('shared/VariaveisAmbienteService');
  private readonly avisados = new Set<string>();

  constructor(private readonly config: ConfigService) {}

  /** Valor da variável (texto sem espaços nas pontas) ou null. */
  get(chave: string): string | null {
    return this.resolver(chave).valor;
  }

  /** O catálogo agrupado, com o valor que está valendo e de onde vem (painel interno). Segredos só com a máscara. */
  listar(): GrupoParametrosResponse[] {
    return paraGruposDeParametros((chave) => this.resolver(chave));
  }

  private resolver(chave: string): ValorEfetivo {
    const def = PARAMETROS_POR_CHAVE.get(chave);
    const doAmbiente = normalizarValor(this.config.get(chave));
    if (doAmbiente !== null) {
      if (!def) return { valor: doAmbiente, origem: 'ambiente' };
      const r = validarParametro(def, doAmbiente);
      if ('valor' in r && r.valor !== null) return { valor: r.valor, origem: 'ambiente' };
      this.avisarUmaVez(chave, `${chave} no ambiente está fora do formato e foi ignorada (vale o padrão).`);
    }
    const padrao = normalizarValor(def?.padrao);
    return { valor: padrao, origem: padrao === null ? 'vazio' : 'padrao' };
  }

  private avisarUmaVez(id: string, mensagem: string): void {
    if (this.avisados.has(id)) return;
    this.avisados.add(id);
    this.logger.warn(mensagem);
  }
}
