import { ArgumentsHost, BadRequestException, HttpException, Logger } from '@nestjs/common';
import { AcessoNegadoException } from '@shared/exception/acesso-negado.exception';
import { BaseException } from '@shared/exception/base.exception';
import { ConflitoException } from '@shared/exception/conflito.exception';
import { LimiteException } from '@shared/exception/limite.exception';
import { GlobalExceptionFilter } from '@shared/exception/global.exception-filter';
import { CifraIds } from '@shared/ids-publicos/cifra-ids';
import { NaoAutorizadoException } from '@shared/exception/nao-autorizado.exception';
import { NaoEncontradoException } from '@shared/exception/nao-encontrado.exception';
import { NegocioException } from '@shared/exception/negocio.exception';
import { ServicoIndisponivelException } from '@shared/exception/servico-indisponivel.exception';

describe('exceções do projeto', () => {
  it.each([
    ['NegocioException', new NegocioException('m', 'COD'), 422, 'COD'],
    ['ConflitoException', new ConflitoException('m', 'COD'), 409, 'COD'],
    ['ServicoIndisponivelException', new ServicoIndisponivelException('m', 'COD'), 503, 'COD'],
    ['NegocioException sem code', new NegocioException('m'), 422, undefined],
    ['AcessoNegadoException', new AcessoNegadoException(), 403, undefined],
    ['NaoAutorizadoException', new NaoAutorizadoException(), 401, undefined],
    ['NaoEncontradoException', new NaoEncontradoException('Autor', 7), 404, undefined],
  ])('%s leva o status e (quando houver) o code no corpo', (_n, excecao, status, code) => {
    expect(excecao).toBeInstanceOf(BaseException);
    expect(excecao.getStatus()).toBe(status);
    const corpo = excecao.getResponse() as Record<string, unknown>;
    expect(corpo.code).toBe(code);
    expect('code' in corpo).toBe(code !== undefined);
  });

  it('LimiteException: 429 com code e segundos no corpo; sem segundos o campo não aparece', () => {
    const com = new LimiteException('Tente de novo em 2 minutos.', 'LIMITE_IA', 90);
    expect(com).toBeInstanceOf(BaseException);
    expect(com.getStatus()).toBe(429);
    expect(com.getResponse()).toEqual({ mensagem: 'Tente de novo em 2 minutos.', statusCode: 429, code: 'LIMITE_IA', segundos: 90 });
    const sem = new LimiteException('Muitas vezes.').getResponse() as Record<string, unknown>;
    expect('segundos' in sem).toBe(false);
    expect('code' in sem).toBe(false);
  });

  it('BaseException repassa os extras sem sobrescrever mensagem e status', () => {
    expect(new BaseException('m', 400, 'C', { campo: 1 }).getResponse()).toEqual({ mensagem: 'm', statusCode: 400, code: 'C', campo: 1 });
  });

  it('mensagens padrão e a de NaoEncontrado com e sem texto próprio', () => {
    const mensagem = (e: BaseException) => (e.getResponse() as { mensagem: string }).mensagem;
    expect(mensagem(new AcessoNegadoException())).toBe('Acesso negado. Permissão insuficiente.');
    expect(mensagem(new NaoAutorizadoException())).toBe('Token ausente ou inválido.');
    expect(mensagem(new NaoEncontradoException('Autor', 7))).toBe('Autor não encontrado.');
    expect(mensagem(new NaoEncontradoException('Autor', 7, 'Outro texto'))).toBe('Outro texto');
  });
});

describe('GlobalExceptionFilter', () => {
  const filtro = new GlobalExceptionFilter(new CifraIds('0'.repeat(64)));
  let aviso: jest.SpyInstance;
  let erroLog: jest.SpyInstance;

  beforeEach(() => {
    aviso = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    erroLog = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  function capturar(excecao: unknown) {
    const resposta = { status: jest.fn().mockReturnThis(), send: jest.fn() };
    const host = { switchToHttp: () => ({ getResponse: () => resposta, getRequest: () => ({}) }) } as unknown as ArgumentsHost;
    filtro.catch(excecao, host);
    return { status: resposta.status.mock.calls[0][0], corpo: resposta.send.mock.calls[0][0] };
  }

  it('exceção do projeto: status, mensagem e code no envelope { dados: [], mensagem, code }', () => {
    expect(capturar(new NegocioException('CPF inválido.', 'CPF_INVALIDO'))).toEqual({
      status: 422,
      corpo: { dados: [], mensagem: 'CPF inválido.', code: 'CPF_INVALIDO' },
    });
    expect(aviso).toHaveBeenCalledWith(expect.stringContaining('[422]'));
  });

  it('LimiteException: o filtro devolve 429 com code e segundos no corpo', () => {
    expect(capturar(new LimiteException('Tente de novo em 1 minuto.', 'LIMITE_IA', 30))).toEqual({
      status: 429,
      corpo: { dados: [], mensagem: 'Tente de novo em 1 minuto.', code: 'LIMITE_IA', segundos: 30 },
    });
  });

  it('exceção do projeto sem code: o corpo não traz a chave code', () => {
    expect(capturar(new NaoEncontradoException('Autor', 1)).corpo).toEqual({ dados: [], mensagem: 'Autor não encontrado.' });
  });

  it('503 do projeto também leva o code (ex.: SERVICO_X_INDISPONIVEL) e é logado como erro', () => {
    const r = capturar(new ServicoIndisponivelException('fora', 'SERVICO_X_INDISPONIVEL'));
    expect(r).toEqual({ status: 503, corpo: { dados: [], mensagem: 'fora', code: 'SERVICO_X_INDISPONIVEL' } });
    expect(erroLog).toHaveBeenCalled();
  });

  it('HttpException do Nest com corpo (validação): usa a mensagem e repassa os campos extras', () => {
    const r = capturar(new BadRequestException({ message: ['nome deve ser texto'], error: 'Bad Request', statusCode: 400, extra: 1 }));
    expect(r.status).toBe(400);
    expect(r.corpo).toEqual({ dados: [], mensagem: ['nome deve ser texto'], extra: 1 });
  });

  it('HttpException com corpo em texto: usa o texto', () => {
    expect(capturar(new HttpException('Muitas requisições', 429))).toEqual({
      status: 429,
      corpo: { dados: [], mensagem: 'Muitas requisições' },
    });
  });

  it('HttpException com objeto sem mensagem: usa a mensagem da própria exceção', () => {
    expect(capturar(new HttpException({ foo: 'bar' }, 418)).corpo).toMatchObject({ dados: [], mensagem: 'Http Exception', foo: 'bar' });
  });

  it('erro qualquer: 500 com mensagem genérica (sem vazar a causa) e o detalhe só no log', () => {
    expect(capturar(new Error('senha do banco = x'))).toEqual({
      status: 500,
      corpo: { dados: [], mensagem: 'Ocorreu um erro inesperado. Tente novamente.' },
    });
    expect(erroLog).toHaveBeenCalledWith(expect.stringContaining('senha do banco'), expect.any(String));
  });

  it('valor lançado que nem é Error (string, undefined) também vira 500', () => {
    expect(capturar('quebrou').status).toBe(500);
    expect(capturar(undefined).status).toBe(500);
  });
});
