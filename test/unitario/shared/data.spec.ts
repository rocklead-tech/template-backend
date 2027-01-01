import {
  dataNoFuso,
  ehDataCalendario,
  ehFusoValido,
  ehInstante,
  formatarData,
  formatarDataHora,
  fusoOuPadrao,
  hojeNoFuso,
  inicioDoMesNoFuso,
  instanteNoFuso,
  primeiroDiaDoMes,
  somarDias,
  somarDiasAoInstante,
  somarMeses,
} from '@shared/utils/data';

/**
 * Datas: instante é `Date` (ISO UTC no JSON); data de calendário é 'YYYY-MM-DD' (texto); "hoje" e períodos são no fuso
 * padrão, nunca no do servidor.
 */
describe('data (fuso e calendário)', () => {
  const SP = 'America/Sao_Paulo';

  describe('validação', () => {
    it('ehDataCalendario aceita só YYYY-MM-DD de um dia que existe', () => {
      expect(ehDataCalendario('2026-02-28')).toBe(true);
      expect(ehDataCalendario('2024-02-29')).toBe(true);
      expect(ehDataCalendario('2026-02-29')).toBe(false);
      expect(ehDataCalendario('2026-13-01')).toBe(false);
      expect(ehDataCalendario('26-01-01')).toBe(false);
      expect(ehDataCalendario(20260101)).toBe(false);
    });

    it('ehInstante exige hora e fuso explícitos', () => {
      expect(ehInstante('2026-11-23T17:30:00.000Z')).toBe(true);
      expect(ehInstante('2026-11-23T17:30-04:00')).toBe(true);
      expect(ehInstante('2026-11-23')).toBe(false);
      expect(ehInstante('2026-11-23T17:30:00')).toBe(false);
      expect(ehInstante('2026-13-23T17:30:00Z')).toBe(false);
      expect(ehInstante(null)).toBe(false);
    });

    it('ehFusoValido aceita só fuso IANA; fusoOuPadrao troca o inválido ou vazio pelo padrão', () => {
      expect(ehFusoValido(SP)).toBe(true);
      expect(ehFusoValido('Marte/Olimpo')).toBe(false);
      expect(ehFusoValido('')).toBe(false);
      expect(ehFusoValido('a'.repeat(65))).toBe(false);
      expect(ehFusoValido(5)).toBe(false);
      expect(fusoOuPadrao('Marte/Olimpo')).toBe(SP);
      expect(fusoOuPadrao(null)).toBe(SP);
      expect(fusoOuPadrao('America/Cuiaba')).toBe('America/Cuiaba');
    });
  });

  describe('"hoje" e o dia do calendário', () => {
    afterEach(() => jest.useRealTimers());

    it('o dia depende do fuso: 01h30 UTC ainda é o dia anterior em Brasília', () => {
      const instante = new Date('2026-12-08T01:30:00Z');

      expect(dataNoFuso(instante, SP)).toBe('2026-12-07');
      expect(dataNoFuso(instante, 'UTC')).toBe('2026-12-08');
      expect(hojeNoFuso(SP, instante)).toBe('2026-12-07');
    });

    it('sem o instante, hojeNoFuso e inicioDoMesNoFuso usam o relógio de agora', () => {
      jest.useFakeTimers({ now: new Date('2027-01-01T02:00:00Z') });

      expect(hojeNoFuso(SP)).toBe('2026-12-31');
      expect(inicioDoMesNoFuso(SP).toISOString()).toBe('2026-12-01T03:00:00.000Z');
    });
  });

  describe('aritmética de datas', () => {
    it('soma dias e meses sem estourar o fim do mês (31/01 + 1 mês = fim de fevereiro)', () => {
      expect(somarDias('2026-12-31', 1)).toBe('2027-01-01');
      expect(somarDias('2026-03-01', -1)).toBe('2026-02-28');
      expect(somarMeses('2026-01-31', 1)).toBe('2026-02-28');
      expect(somarMeses('2024-01-31', 1)).toBe('2024-02-29');
      expect(somarMeses('2026-11-15', 3)).toBe('2027-02-15');
      expect(primeiroDiaDoMes('2026-12-08')).toBe('2026-12-01');
      expect(somarDiasAoInstante(new Date('2026-01-01T00:00:00Z'), 30).toISOString()).toBe('2026-01-31T00:00:00.000Z');
    });

    it('instanteNoFuso: meia-noite de Brasília é 03:00Z, e a hora informada vale', () => {
      expect(instanteNoFuso('2026-12-08', SP).toISOString()).toBe('2026-12-08T03:00:00.000Z');
      expect(instanteNoFuso('2026-12-08', SP, '10:30').toISOString()).toBe('2026-12-08T13:30:00.000Z');
      expect(instanteNoFuso('2026-11-23', 'America/Cuiaba').toISOString()).toBe('2026-11-23T04:00:00.000Z');
    });

    it('início do mês no fuso, como instante', () => {
      expect(inicioDoMesNoFuso(SP, new Date('2026-12-15T12:00:00Z')).toISOString()).toBe('2026-12-01T03:00:00.000Z');
    });
  });

  describe('formatação para mensagens do servidor', () => {
    it('formatarDataHora usa o fuso; formatarData só reordena a data de calendário', () => {
      expect(formatarDataHora(new Date('2026-12-08T15:05:00Z'), SP)).toBe('08/12/2026 12:05');
      expect(formatarData('2026-12-08')).toBe('08/12/2026');
    });
  });
});
