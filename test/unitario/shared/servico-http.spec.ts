import { Logger } from '@nestjs/common';
import { DestinoServico, ServicoHttp } from '@shared/business/adapter/servico-http';
import { VariaveisAmbienteService } from '@shared/business/service/variaveis-ambiente.service';
import { mockDe, Mockado } from '../../util/mock';

/**
 * ServicoHttp: o cliente comum para chamar um `servico-*`. Os adapters dos módulos só dizem o destino e a rota; o
 * endereço, a chave, o timeout e a tradução dos erros ficam aqui.
 */

const DESTINO: DestinoServico = {
  nome: 'servico-exemplo',
  parametroUrl: 'SERVICO_EXEMPLO_URL',
  variavelChave: 'SERVICO_EXEMPLO_API_KEY',
  codigoIndisponivel: 'SERVICO_EXEMPLO_INDISPONIVEL',
  mensagemIndisponivel: 'O serviço de exemplo não respondeu.',
};

const CHAVE = 'chave-secreta-do-aplicativo';

/** Resposta do `fetch` com o status e o corpo dados; `corpo` função que lança = resposta que não é JSON. */
function resposta(status: number, corpo: unknown = { dados: [], paginacao: {}, mensagem: '' }): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: typeof corpo === 'function' ? corpo : () => Promise.resolve(corpo),
  } as unknown as Response;
}

const naoEhJson = () => Promise.reject(new SyntaxError('Unexpected token < in JSON'));

describe('ServicoHttp (cliente dos servico-*)', () => {
  let fetchMock: jest.SpiedFunction<typeof fetch>;
  let aviso: jest.SpyInstance;
  let falha: jest.SpyInstance;
  let variaveis: Mockado<VariaveisAmbienteService>;
  let http: ServicoHttp;

  /** O que o `fetch` recebeu na primeira chamada. */
  const chamada = () => ({ url: fetchMock.mock.calls[0][0] as string, init: fetchMock.mock.calls[0][1] as RequestInit });
  const cabecalhos = () => chamada().init.headers as Record<string, string>;

  beforeEach(() => {
    aviso = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    falha = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(resposta(200));
    variaveis = mockDe<VariaveisAmbienteService>();
    variaveis.get.mockImplementation(
      (chave: string) => ({ SERVICO_EXEMPLO_URL: 'http://servico:3030', SERVICO_EXEMPLO_API_KEY: CHAVE })[chave] ?? null,
    );
    http = new ServicoHttp(variaveis as never);
  });

  describe('resposta de sucesso', () => {
    it('devolve o envelope Retorno do serviço como veio', async () => {
      const envelope = { dados: [{ id: 1 }], paginacao: { pagina: 1, limite: 10, total: 1, totalPaginas: 1 }, mensagem: 'ok' };
      fetchMock.mockResolvedValue(resposta(200, envelope));

      await expect(http.chamar(DESTINO, { metodo: 'GET', rota: '/api/itens' })).resolves.toEqual(envelope);
    });

    it('201 (criação) também é sucesso', async () => {
      fetchMock.mockResolvedValue(resposta(201, { dados: [{ id: 2 }], paginacao: {}, mensagem: 'Criado.' }));

      await expect(http.chamar(DESTINO, { metodo: 'POST', rota: '/api/itens', corpo: {} })).resolves.toMatchObject({ mensagem: 'Criado.' });
    });
  });

  describe('montagem da requisição', () => {
    it('o endereço vem do parâmetro do destino, lido na hora da chamada', async () => {
      await http.chamar(DESTINO, { metodo: 'GET', rota: '/api/itens/3' });

      expect(variaveis.get).toHaveBeenCalledWith('SERVICO_EXEMPLO_URL');
      expect(chamada().url).toBe('http://servico:3030/api/itens/3');
      expect(chamada().init.method).toBe('GET');
    });

    it('a barra no fim do endereço é descartada (não vira "//api")', async () => {
      variaveis.get.mockImplementation((chave: string) => (chave === 'SERVICO_EXEMPLO_URL' ? 'http://servico:3030//' : CHAVE));

      await http.chamar(DESTINO, { metodo: 'GET', rota: '/api/itens' });

      expect(chamada().url).toBe('http://servico:3030/api/itens');
    });

    it('manda a chave do aplicativo no X-Api-Key', async () => {
      await http.chamar(DESTINO, { metodo: 'GET', rota: '/api/itens' });

      expect(variaveis.get).toHaveBeenCalledWith('SERVICO_EXEMPLO_API_KEY');
      expect(cabecalhos()['X-Api-Key']).toBe(CHAVE);
    });

    it('sem endereço nem chave configurados, não quebra ao montar (o serviço recusa ou a rede falha: 503)', async () => {
      variaveis.get.mockReturnValue(null);

      await http.chamar(DESTINO, { metodo: 'GET', rota: '/api/itens' });

      expect(chamada().url).toBe('/api/itens');
      expect(cabecalhos()['X-Api-Key']).toBe('');
    });

    it('a query leva só os valores preenchidos: undefined, null e texto vazio ficam de fora', async () => {
      await http.chamar(DESTINO, {
        metodo: 'GET',
        rota: '/api/itens',
        query: { busca: 'caneca azul', pagina: 2, ativo: false, zero: 0, vazio: '', nulo: null, ausente: undefined },
      });

      expect(chamada().url).toBe('http://servico:3030/api/itens?busca=caneca+azul&pagina=2&ativo=false&zero=0');
    });

    it.each([
      ['sem query', undefined],
      ['com a query toda vazia', { busca: '', pagina: undefined }],
    ])('%s: a URL não ganha "?"', async (_caso, query) => {
      await http.chamar(DESTINO, { metodo: 'GET', rota: '/api/itens', query });

      expect(chamada().url).toBe('http://servico:3030/api/itens');
    });

    it('com corpo: envia o JSON e o Content-Type', async () => {
      await http.chamar(DESTINO, { metodo: 'PUT', rota: '/api/itens/3', corpo: { nome: 'Caneca' } });

      expect(chamada().init.method).toBe('PUT');
      expect(chamada().init.body).toBe(JSON.stringify({ nome: 'Caneca' }));
      expect(cabecalhos()['Content-Type']).toBe('application/json');
    });

    it('sem corpo: nem body nem Content-Type (GET e DELETE)', async () => {
      await http.chamar(DESTINO, { metodo: 'DELETE', rota: '/api/itens/3' });

      expect(chamada().init.body).toBeUndefined();
      expect(cabecalhos()).not.toHaveProperty('Content-Type');
    });

    it('toda chamada tem limite de tempo (AbortSignal)', async () => {
      await http.chamar(DESTINO, { metodo: 'GET', rota: '/api/itens' });

      expect(chamada().init.signal).toBeInstanceOf(AbortSignal);
    });
  });

  describe('erros da própria requisição (400, 404, 409, 422): passam para o front como vieram', () => {
    it.each([400, 404, 409, 422])('%s: mesmo status, mensagem e code', async (status) => {
      fetchMock.mockResolvedValue(resposta(status, { dados: [], mensagem: 'Produto não encontrado.', code: 'PRODUTO_NAO_ENCONTRADO' }));

      await expect(http.chamar(DESTINO, { metodo: 'GET', rota: '/api/itens/9' })).rejects.toMatchObject({
        status,
        response: { mensagem: 'Produto não encontrado.', statusCode: status, code: 'PRODUTO_NAO_ENCONTRADO' },
      });
    });

    it('400 de validação: a mensagem em lista segue como lista (mesmo formato do 400 deste backend)', async () => {
      const mensagens = ['O nome tem de 2 a 120 caracteres.', 'O preço não pode ser negativo.'];
      fetchMock.mockResolvedValue(resposta(400, { dados: [], mensagem: mensagens }));

      await expect(http.chamar(DESTINO, { metodo: 'POST', rota: '/api/itens', corpo: {} })).rejects.toMatchObject({
        status: 400,
        response: { mensagem: mensagens },
      });
    });

    it('sem code no corpo: o erro sai sem code', async () => {
      fetchMock.mockResolvedValue(resposta(409, { dados: [], mensagem: 'Já existe.' }));

      const erro = (await http.chamar(DESTINO, { metodo: 'POST', rota: '/api/itens', corpo: {} }).catch((e: unknown) => e)) as {
        getResponse(): object;
      };

      expect(erro.getResponse()).not.toHaveProperty('code');
    });

    it.each([
      ['corpo sem mensagem', () => Promise.resolve({ dados: [] })],
      ['corpo que não é JSON', naoEhJson],
    ])('%s: usa a mensagem genérica, com o mesmo status', async (_caso, corpo) => {
      fetchMock.mockResolvedValue(resposta(404, corpo));

      await expect(http.chamar(DESTINO, { metodo: 'GET', rota: '/api/itens/9' })).rejects.toMatchObject({
        status: 404,
        response: { mensagem: 'Não foi possível concluir a operação.' },
      });
    });

    it('vai para o log como aviso (não é falha deste backend)', async () => {
      fetchMock.mockResolvedValue(resposta(404, { dados: [], mensagem: 'x' }));

      await http.chamar(DESTINO, { metodo: 'GET', rota: '/api/itens/9' }).catch(() => undefined);

      expect(aviso).toHaveBeenCalledWith('servico-exemplo respondeu 404 em GET /api/itens/9');
      expect(falha).not.toHaveBeenCalled();
    });
  });

  describe('serviço fora do ar ou mal configurado: 503 com o code e a mensagem de quem chama', () => {
    const indisponivel = { status: 503, response: { mensagem: DESTINO.mensagemIndisponivel, code: DESTINO.codigoIndisponivel } };

    it.each([
      [401, 'chave do aplicativo errada'],
      [403, 'chave sem acesso'],
      [429, 'limite de requisições do serviço'],
      [500, 'erro interno do serviço'],
      [502, 'gateway'],
      [503, 'serviço fora do ar'],
    ])('%s (%s)', async (status) => {
      fetchMock.mockResolvedValue(resposta(status, { dados: [], mensagem: 'detalhe interno do serviço', code: 'OUTRO_CODE' }));

      await expect(http.chamar(DESTINO, { metodo: 'GET', rota: '/api/itens' })).rejects.toMatchObject(indisponivel);
    });

    it('timeout (o serviço não respondeu em 5 s)', async () => {
      fetchMock.mockRejectedValue(new DOMException('The operation was aborted due to timeout', 'TimeoutError'));

      await expect(http.chamar(DESTINO, { metodo: 'GET', rota: '/api/itens' })).rejects.toMatchObject(indisponivel);
    });

    it('falha de rede (conexão recusada, DNS)', async () => {
      fetchMock.mockRejectedValue(new TypeError('fetch failed'));

      await expect(http.chamar(DESTINO, { metodo: 'GET', rota: '/api/itens' })).rejects.toMatchObject(indisponivel);
    });

    it('200 com corpo que não é JSON', async () => {
      fetchMock.mockResolvedValue(resposta(200, naoEhJson));

      await expect(http.chamar(DESTINO, { metodo: 'GET', rota: '/api/itens' })).rejects.toMatchObject(indisponivel);
    });

    it.each([
      ['sem dados', { mensagem: 'ok' }],
      ['dados que não são lista', { dados: { id: 1 }, mensagem: 'ok' }],
      ['corpo nulo', null],
    ])('200 fora do envelope Retorno (%s)', async (_caso, corpo) => {
      fetchMock.mockResolvedValue(resposta(200, corpo));

      await expect(http.chamar(DESTINO, { metodo: 'GET', rota: '/api/itens' })).rejects.toMatchObject(indisponivel);
    });

    it('vai para o log como falha', async () => {
      fetchMock.mockResolvedValue(resposta(500));

      await http.chamar(DESTINO, { metodo: 'GET', rota: '/api/itens' }).catch(() => undefined);

      expect(falha).toHaveBeenCalledWith('servico-exemplo respondeu 500 em GET /api/itens');
    });
  });

  describe('o log nunca leva a query, o corpo nem a chave', () => {
    const requisicao = {
      metodo: 'POST' as const,
      rota: '/api/itens',
      query: { busca: 'cpf-12345678900' },
      corpo: { senha: 'corpo-confidencial' },
    };

    /** Todo texto que foi para o log nesta chamada. */
    const tudoQueFoiLogado = () => [...aviso.mock.calls, ...falha.mock.calls].map((c) => String(c[0])).join('\n');

    it.each([
      ['erro repassado (422)', () => fetchMock.mockResolvedValue(resposta(422, { dados: [], mensagem: 'x' }))],
      ['erro do serviço (500)', () => fetchMock.mockResolvedValue(resposta(500))],
      ['falha de rede', () => fetchMock.mockRejectedValue(new TypeError('fetch failed'))],
    ])('%s', async (_caso, preparar) => {
      preparar();

      await http.chamar(DESTINO, requisicao).catch(() => undefined);

      const log = tudoQueFoiLogado();
      expect(log).toContain('POST /api/itens');
      expect(log).not.toContain('cpf-12345678900');
      expect(log).not.toContain('corpo-confidencial');
      expect(log).not.toContain(CHAVE);
    });
  });
});
