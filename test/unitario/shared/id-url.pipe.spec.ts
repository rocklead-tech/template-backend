import { IdUrlPipe } from '@shared/utils/id-url.pipe';

/** IdUrlPipe: o id da URL (já decifrado pelo interceptor de ids públicos) é um inteiro positivo; o resto é 404. */
describe('IdUrlPipe', () => {
  const pipe = new IdUrlPipe();

  it.each([
    ['7', 7],
    ['123', 123],
    [5, 5],
  ])('%p vira o número %p', (entrada, esperado) => {
    expect(pipe.transform(entrada)).toBe(esperado);
  });

  it.each(['abc', '0', '-1', '1.5', '', '1e3', '99999999999999999999', 0, -3, 1.5, null, undefined, NaN])(
    '%p é 404, sem dizer por quê (não revela nada sobre os ids)',
    (entrada) => {
      expect(() => pipe.transform(entrada)).toThrow(expect.objectContaining({ status: 404 }));
    },
  );
});
