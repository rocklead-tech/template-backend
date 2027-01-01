/**
 * Ids públicos (arquivo idêntico em todo BFF de aplicativo; regras: skill `arquitetura-backend`, seção 5.1, do claude-sdd).
 *
 * `@SemCifraIds()` (sem campos): a rota (ou o controller) fica fora da cifra, nos dois sentidos. Use só onde quem
 * chama não é o front: avisos de serviços (chave de integração), área interna, health, páginas do servidor.
 *
 * `@SemCifraIds('pagamentoId', ...)`: só esses campos ficam fora (têm nome de id mas não são id do banco deste
 * backend, ex.: um número de outro sistema que o front mostra).
 */
import { SetMetadata } from '@nestjs/common';

export const SEM_CIFRA_IDS = 'semCifraIds';

export const SemCifraIds = (...campos: string[]) => SetMetadata(SEM_CIFRA_IDS, campos.length ? campos : true);
