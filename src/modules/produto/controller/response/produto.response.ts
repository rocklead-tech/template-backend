export interface ProdutoResponse {
  /** Número no serviço; para o front sai cifrado (campo de id). */
  id: number;
  codigo: string;
  nome: string;
  descricao: string | null;
  preco: number;
  situacao: 'ATIVO' | 'INATIVO';
  /** Instantes ISO 8601 em UTC. */
  criadoEm: string;
  atualizadoEm: string;
}
