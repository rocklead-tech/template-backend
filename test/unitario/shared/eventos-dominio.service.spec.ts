import { Logger } from '@nestjs/common';
import { EventosDominioService } from '@shared/business/service/eventos-dominio.service';

/** EventosDominioService: eventos entre módulos, em memória. Quem publica não conhece quem reage. */
describe('EventosDominioService', () => {
  it('chama todos os ouvintes do evento, em sequência e na ordem de registro, com os dados do evento', async () => {
    const eventos = new EventosDominioService();
    const recebidos: string[] = [];
    eventos.ao('exemplo.algo-feito', (dados) => {
      recebidos.push(`a:${JSON.stringify(dados)}`);
      return Promise.resolve();
    });
    eventos.ao('exemplo.algo-feito', () => {
      recebidos.push('b');
    });

    await eventos.emitir('exemplo.algo-feito', { valor: 1 });

    expect(recebidos).toEqual(['a:{"valor":1}', 'b']);
  });

  it('o erro de um ouvinte vai para o log e não derruba quem publicou nem os outros ouvintes', async () => {
    const aviso = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    const eventos = new EventosDominioService();
    const segundo = jest.fn();
    eventos.ao('x.y', () => {
      throw new Error('quebrou');
    });
    eventos.ao('x.y', segundo);

    await expect(eventos.emitir('x.y', 1)).resolves.toBeUndefined();

    expect(segundo).toHaveBeenCalledWith(1);
    expect(aviso).toHaveBeenCalledWith(expect.stringContaining('quebrou'));
  });

  it('evento sem ouvinte não faz nada', async () => {
    await expect(new EventosDominioService().emitir('nada.aconteceu', 1)).resolves.toBeUndefined();
  });
});
