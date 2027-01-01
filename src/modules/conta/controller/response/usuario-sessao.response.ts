export interface UsuarioSessaoResponse {
  /** `sub` do token; sai cifrado para o front (campo de id). */
  id: string;
  nome: string;
  sobrenome: string | null;
  email: string | null;
  foto: string | null;
}
