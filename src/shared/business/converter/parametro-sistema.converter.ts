import { GrupoParametrosResponse } from '../../controller/response/parametro-sistema/grupo-parametros.response';
import { ParametroSistemaResponse } from '../../controller/response/parametro-sistema/parametro-sistema.response';
import { CATALOGO_PARAMETROS, DefinicaoParametro, GRUPOS_PARAMETROS, mascararSegredo } from '../../utils/parametros-sistema';

export interface ValorEfetivo {
  valor: string | null;
  origem: 'ambiente' | 'padrao' | 'vazio';
}

/** O catálogo agrupado na ordem dos grupos; grupo sem parâmetro não aparece. */
export function paraGruposDeParametros(valorDe: (chave: string) => ValorEfetivo): GrupoParametrosResponse[] {
  return GRUPOS_PARAMETROS.map((grupo) => ({
    id: grupo.id,
    titulo: grupo.titulo,
    descricao: grupo.descricao,
    parametros: CATALOGO_PARAMETROS.filter((d) => d.grupo === grupo.id).map((d) => paraParametroResponse(d, valorDe(d.chave))),
  })).filter((g) => g.parametros.length);
}

function paraParametroResponse(def: DefinicaoParametro, efetivo: ValorEfetivo): ParametroSistemaResponse {
  const segredo = def.tipo === 'segredo';
  return {
    chave: def.chave,
    rotulo: def.rotulo,
    descricao: def.descricao,
    tipo: def.tipo,
    unidade: def.unidade ?? null,
    valor: segredo ? null : efetivo.valor,
    preenchido: efetivo.valor !== null,
    mascara: segredo ? mascararSegredo(efetivo.valor) : null,
    origem: efetivo.origem,
    padrao: def.padrao ?? null,
  };
}
