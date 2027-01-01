import { criarRetorno, criarRetornoLista, criarRetornoVazio } from '@shared/utils/retorno';

/** O envelope Retorno<T> de toda resposta: `{ dados: T[], paginacao, mensagem }`. */
describe('retorno (envelope Retorno<T>)', () => {
  it('criarRetorno embrulha um item ou uma lista, com paginação vazia por padrão', () => {
    expect(criarRetorno({ a: 1 })).toEqual({ dados: [{ a: 1 }], paginacao: {}, mensagem: '' });
    expect(criarRetorno([1, 2], 'ok')).toEqual({ dados: [1, 2], paginacao: {}, mensagem: 'ok' });
    const paginacao = { pagina: 1, limite: 10, total: 1, totalPaginas: 1 };
    expect(criarRetorno(1, '', paginacao).paginacao).toBe(paginacao);
  });

  it('criarRetornoLista calcula o total de páginas, arredondando para cima', () => {
    expect(criarRetornoLista([1], 21, 2, 10).paginacao).toEqual({ pagina: 2, limite: 10, total: 21, totalPaginas: 3 });
    expect(criarRetornoLista([], 0, 1, 10, 'vazio')).toMatchObject({ dados: [], mensagem: 'vazio', paginacao: { totalPaginas: 0 } });
  });

  it('criarRetornoVazio: dados [] e a mensagem', () => {
    expect(criarRetornoVazio('Sessão encerrada.')).toEqual({ dados: [], paginacao: {}, mensagem: 'Sessão encerrada.' });
    expect(criarRetornoVazio().mensagem).toBe('');
  });
});
