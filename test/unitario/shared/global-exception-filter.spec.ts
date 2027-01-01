import { ArgumentsHost, HttpException, Logger } from '@nestjs/common';
import { GlobalExceptionFilter } from '@shared/exception/global.exception-filter';
import { BaseException } from '@shared/exception/base.exception';
import { NaoEncontradoException } from '@shared/exception/nao-encontrado.exception';
import { CifraIds, IDS_PUBLICOS_REQUISICAO } from '@shared/ids-publicos/cifra-ids';

const cifra = new CifraIds('0123456789abcdef'.repeat(4));

describe('GlobalExceptionFilter', () => {
  const filtro = new GlobalExceptionFilter(cifra);

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  function executar(excecao: unknown, requisicao: Record<string, unknown>) {
    const send = jest.fn();
    const status = jest.fn(() => ({ send }));
    const host = { switchToHttp: () => ({ getResponse: () => ({ status }), getRequest: () => requisicao }) } as unknown as ArgumentsHost;
    filtro.catch(excecao, host);
    return { status, send };
  }

  const comExtras = () => new HttpException({ mensagem: 'Há pendências.', code: 'PENDENCIAS', pendentes: [{ id: 12, pagamentoId: 99 }] }, 409);

  it('cifra os ids dos extras quando o interceptor marcou um Set, menos os campos ignorados', () => {
    const { status, send } = executar(comExtras(), { [IDS_PUBLICOS_REQUISICAO]: new Set(['pagamentoId']) });
    expect(status).toHaveBeenCalledWith(409);
    expect(send).toHaveBeenCalledWith({
      dados: [],
      mensagem: 'Há pendências.',
      code: 'PENDENCIAS',
      pendentes: [{ id: cifra.cifrar(12), pagamentoId: 99 }],
    });
  });

  it('cifra os ids dos extras sem ignorar nada quando não há marca (erro antes do interceptor)', () => {
    const { send } = executar(comExtras(), {});
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ pendentes: [{ id: cifra.cifrar(12), pagamentoId: cifra.cifrar(99) }] }));
  });

  it('não cifra os extras na rota fora da cifra (marca false)', () => {
    const { send } = executar(comExtras(), { [IDS_PUBLICOS_REQUISICAO]: false });
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ pendentes: [{ id: 12, pagamentoId: 99 }] }));
  });

  it('funciona sem objeto de requisição', () => {
    const { send } = executar(comExtras(), undefined as never);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ code: 'PENDENCIAS' }));
  });

  it('exceção do projeto: status e mensagem sem o id', () => {
    const { status, send } = executar(new NaoEncontradoException('Cliente', 12), {});
    expect(status).toHaveBeenCalledWith(404);
    expect(send).toHaveBeenCalledWith({ dados: [], mensagem: 'Cliente não encontrado.' });
  });

  it('BaseException: code e extras do corpo também saem cifrados, respeitando a marca', () => {
    const excecao = new BaseException('Conflito.', 409, 'CONFLITO', { itemId: 12, pagamentoId: 99 });
    const { send } = executar(excecao, { [IDS_PUBLICOS_REQUISICAO]: new Set(['pagamentoId']) });
    expect(send).toHaveBeenCalledWith({ dados: [], mensagem: 'Conflito.', code: 'CONFLITO', itemId: cifra.cifrar(12), pagamentoId: 99 });
    expect(executar(excecao, { [IDS_PUBLICOS_REQUISICAO]: false }).send).toHaveBeenCalledWith(expect.objectContaining({ itemId: 12 }));
  });

  it('erro desconhecido vira 500 genérico', () => {
    const { status, send } = executar(new Error('boom'), {});
    expect(status).toHaveBeenCalledWith(500);
    expect(send).toHaveBeenCalledWith({ dados: [], mensagem: 'Ocorreu um erro inesperado. Tente novamente.' });
  });

  it('HttpException com corpo em texto usa o texto como mensagem', () => {
    const { send } = executar(new HttpException('Falhou', 400), {});
    expect(send).toHaveBeenCalledWith({ dados: [], mensagem: 'Falhou' });
  });
});
