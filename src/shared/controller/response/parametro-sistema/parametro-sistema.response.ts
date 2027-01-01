export interface ParametroSistemaResponse {
  chave: string;
  rotulo: string;
  descricao: string;
  tipo: string;
  unidade: string | null;
  /** Valor que está valendo. Segredo nunca volta: use `preenchido` e `mascara`. */
  valor: string | null;
  preenchido: boolean;
  mascara: string | null;
  /** `ambiente`, `padrao` ou `vazio`. */
  origem: string;
  padrao: string | null;
}
