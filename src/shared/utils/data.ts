/**
 * Datas e horas — regra do projeto (ver `.claude/rules/arquitetura.md`, "Datas e horas").
 *
 * - **Instante** (algo que aconteceu ou vai acontecer num momento: criado_em, pago_em, início do agendamento):
 *   `timestamptz` no banco, `Date` no código, ISO 8601 em UTC (`...Z`) no JSON. Quem mostra é o front, no fuso do aparelho.
 * - **Data de calendário** (vencimento, data prevista, previsão de entrega, validade): `date` no banco e
 *   `'YYYY-MM-DD'` (string) no código e no JSON. Nunca vira `Date` (meia-noite UTC cai no dia anterior no Brasil).
 * - **"Hoje", "este mês" e períodos** são sempre no **fuso padrão** (`FUSO_PADRAO`), nunca no do servidor.
 *
 * O processo roda em UTC (`TZ=UTC` no main.ts e no Dockerfile), mas o código **não depende disso**: nada de
 * `getHours`/`setHours`/`getMonth`/`toISOString().slice(0, 10)` para regra de negócio. Use as funções abaixo.
 */

/** Fuso padrão do calendário (parâmetro `FUSO_PADRAO`; este é o valor de reserva). */
export const FUSO_PADRAO = 'America/Sao_Paulo';

const DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;

export function ehDataCalendario(valor: unknown): valor is string {
  if (typeof valor !== 'string' || !DATA_ISO.test(valor)) return false;
  const [a, m, d] = valor.split('-').map(Number);
  const t = new Date(Date.UTC(a, m - 1, d));
  return t.getUTCFullYear() === a && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** Instante ISO 8601 com hora e fuso explícitos (ex.: '2026-11-23T17:30:00.000Z' ou '...-04:00'). */
export function ehInstante(valor: unknown): valor is string {
  return (
    typeof valor === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:?\d{2})$/.test(valor) &&
    !Number.isNaN(Date.parse(valor))
  );
}

export function ehFusoValido(fuso: unknown): fuso is string {
  if (typeof fuso !== 'string' || !fuso || fuso.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: fuso });
    return true;
  } catch {
    return false;
  }
}

/** Fuso válido ou o padrão (para dado antigo ou vazio). */
export function fusoOuPadrao(fuso?: string | null): string {
  return ehFusoValido(fuso) ? fuso : FUSO_PADRAO;
}

const formatadores = new Map<string, Intl.DateTimeFormat>();
function partes(instante: Date, fuso: string) {
  let f = formatadores.get(fuso);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: fuso,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatadores.set(fuso, f);
  }
  const p = Object.fromEntries(f.formatToParts(instante).map((x) => [x.type, x.value]));
  return { ano: +p.year, mes: +p.month, dia: +p.day, hora: +p.hour, minuto: +p.minute, segundo: +p.second };
}

const doisDigitos = (n: number) => String(n).padStart(2, '0');

/** Dia do calendário ('YYYY-MM-DD') em que o instante cai no fuso. */
export function dataNoFuso(instante: Date, fuso: string): string {
  const p = partes(instante, fuso);
  return `${p.ano}-${doisDigitos(p.mes)}-${doisDigitos(p.dia)}`;
}

/** "Hoje" para quem está no fuso (ex.: o FUSO_PADRAO). */
export function hojeNoFuso(fuso: string, agora = new Date()): string {
  return dataNoFuso(agora, fuso);
}

/** Primeiro dia do mês de uma data ('YYYY-MM-01'). */
export function primeiroDiaDoMes(data: string): string {
  return `${data.slice(0, 7)}-01`;
}

/** Soma dias a uma data de calendário (aritmética pura, sem fuso). */
export function somarDias(data: string, dias: number): string {
  const [a, m, d] = data.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

/** Soma meses a uma data de calendário; 31/01 + 1 mês = 28 (ou 29)/02, nunca 03/03. */
export function somarMeses(data: string, meses: number): string {
  const [a, m, d] = data.split('-').map(Number);
  const ultimoDia = new Date(Date.UTC(a, m - 1 + meses + 1, 0)).getUTCDate();
  return new Date(Date.UTC(a, m - 1 + meses, Math.min(d, ultimoDia))).toISOString().slice(0, 10);
}

/** Instante + N períodos de 24 h (prazos: "válido por 30 dias", "24 h para cancelar"). */
export function somarDiasAoInstante(instante: Date, dias: number): Date {
  return new Date(instante.getTime() + dias * 86_400_000);
}

/** Diferença do fuso para UTC, em minutos, naquele instante (Brasília = −180). */
function deslocamentoMin(instante: Date, fuso: string): number {
  const p = partes(instante, fuso);
  const comoUtc = Date.UTC(p.ano, p.mes - 1, p.dia, p.hora, p.minuto, p.segundo);
  return Math.round((comoUtc - Math.floor(instante.getTime() / 1000) * 1000) / 60_000);
}

/** Instante de uma data e hora "de parede" no fuso (ex.: 2026-11-23 00:00 em Campo Grande = 04:00Z). */
export function instanteNoFuso(data: string, fuso: string, hora = '00:00'): Date {
  const [a, m, d] = data.split('-').map(Number);
  const [h, mi] = hora.split(':').map(Number);
  const parede = Date.UTC(a, m - 1, d, h, mi);
  let t = parede - deslocamentoMin(new Date(parede), fuso) * 60_000;
  const ajuste = deslocamentoMin(new Date(t), fuso);
  t = parede - ajuste * 60_000; // segunda passada: acerta a virada de horário de verão
  return new Date(t);
}

/** Início do mês corrente no fuso, como instante (para contagens "no mês" dos limites do plano). */
export function inicioDoMesNoFuso(fuso: string, agora = new Date()): Date {
  return instanteNoFuso(primeiroDiaDoMes(hojeNoFuso(fuso, agora)), fuso);
}

/** Texto 'dd/MM/yyyy HH:mm' no fuso (para mensagens geradas no servidor). */
export function formatarDataHora(instante: Date, fuso: string): string {
  const p = partes(instante, fuso);
  return `${doisDigitos(p.dia)}/${doisDigitos(p.mes)}/${p.ano} ${doisDigitos(p.hora)}:${doisDigitos(p.minuto)}`;
}

/** Texto 'dd/MM/yyyy' de uma data de calendário. */
export function formatarData(data: string): string {
  const [a, m, d] = data.split('-');
  return `${d}/${m}/${a}`;
}
