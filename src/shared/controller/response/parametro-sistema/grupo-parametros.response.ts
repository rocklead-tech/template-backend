import { ParametroSistemaResponse } from './parametro-sistema.response';

export interface GrupoParametrosResponse {
  id: string;
  titulo: string;
  descricao: string;
  parametros: ParametroSistemaResponse[];
}
