import { VariaveisAmbienteService } from '../business/service/variaveis-ambiente.service';

/** Endereço no front: `FRONTEND_URL` sem a barra final + o caminho (que começa com `/`). */
export function linkDoFront(variaveis: VariaveisAmbienteService, caminho: string): string {
  const base = (variaveis.get('FRONTEND_URL') ?? '').replace(/\/+$/, '');
  return `${base}${caminho}`;
}
