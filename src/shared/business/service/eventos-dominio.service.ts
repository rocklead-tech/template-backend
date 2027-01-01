import { Injectable, Logger } from '@nestjs/common';

/**
 * Eventos entre módulos. Quem publica não conhece quem reage (evita ciclo entre services). O nome é
 * `<modulo>.<fato-no-passado>` e o corpo, um DTO público; ao criar um evento, declare-o aqui para o tipo ser conferido.
 */
export interface EventosDominio {
  [evento: string]: unknown;
}

type Ouvinte<K extends string & keyof EventosDominio> = (dados: EventosDominio[K]) => Promise<void> | void;

/**
 * Pub/sub em memória e no mesmo processo. Os ouvintes rodam em sequência e nunca derrubam quem publicou (o erro vai só
 * para o log). Com mais de uma réplica, cada uma trata os próprios eventos.
 */
@Injectable()
export class EventosDominioService {
  private readonly logger = new Logger('shared/EventosDominioService');
  private readonly ouvintes = new Map<string, Ouvinte<string>[]>();

  ao<K extends string & keyof EventosDominio>(evento: K, ouvinte: Ouvinte<K>): void {
    this.ouvintes.set(evento, [...(this.ouvintes.get(evento) ?? []), ouvinte]);
  }

  async emitir<K extends string & keyof EventosDominio>(evento: K, dados: EventosDominio[K]): Promise<void> {
    for (const ouvinte of this.ouvintes.get(evento) ?? []) {
      try {
        await ouvinte(dados);
      } catch (e) {
        this.logger.warn(`Evento ${String(evento)} falhou num ouvinte: ${(e as Error).message}`);
      }
    }
  }
}
