import { Logger } from '@nestjs/common';
import { AutenticacaoAdapter } from '@shared/business/adapter/autenticacao.adapter';
import { VariaveisAmbienteService } from '@shared/business/service/variaveis-ambiente.service';
import { mockDe, erro } from '../../util/mock';
import { payloadDe } from '../../util/fabrica';

const resposta = (status: number, corpo: unknown = {}) => ({ status, ok: status < 300, json: async () => corpo }) as Response;

describe('AutenticacaoAdapter (servico-autenticacao)', () => {
  let fetchMock: jest.SpyInstance;
  let adapter: AutenticacaoAdapter;

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
    fetchMock = jest.spyOn(global, 'fetch');
    const variaveis = mockDe<VariaveisAmbienteService>();
    variaveis.get.mockImplementation((c: string) => (c === 'SERVICO_AUTENTICACAO_URL' ? 'http://auth' : null));
    adapter = new AutenticacaoAdapter(variaveis as never);
  });

  describe('validarToken', () => {
    it('token válido: devolve o payload do serviço', async () => {
      const payload = payloadDe();
      fetchMock.mockResolvedValue(resposta(200, payload));
      await expect(adapter.validarToken('tok')).resolves.toEqual(payload);
      expect(fetchMock.mock.calls[0][0]).toBe('http://auth/api/validar');
      expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'POST', body: JSON.stringify({ token: 'tok' }) });
    });

    describe('com o SERVICO_AUTENTICACAO_APP_ID', () => {
      const APP_ID = '6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b';

      const comAppId = (appId: string | null) => {
        const variaveis = mockDe<VariaveisAmbienteService>();
        variaveis.get.mockImplementation((c: string) =>
          c === 'SERVICO_AUTENTICACAO_URL' ? 'http://auth' : c === 'SERVICO_AUTENTICACAO_APP_ID' ? appId : null,
        );
        return new AutenticacaoAdapter(variaveis as never);
      };

      it('preenchido: o corpo leva o token e o aplicativo', async () => {
        fetchMock.mockResolvedValue(resposta(200, payloadDe()));
        await comAppId(APP_ID).validarToken('tok');
        expect(fetchMock.mock.calls[0][0]).toBe('http://auth/api/validar');
        expect((fetchMock.mock.calls[0][1] as RequestInit).body).toBe(JSON.stringify({ token: 'tok', aplicativo: APP_ID }));
      });

      it.each([[''], [null]])('vazio ou nulo (%p): o corpo leva só o token, como antes', async (appId) => {
        fetchMock.mockResolvedValue(resposta(200, payloadDe()));
        await comAppId(appId).validarToken('tok');
        expect((fetchMock.mock.calls[0][1] as RequestInit).body).toBe(JSON.stringify({ token: 'tok' }));
      });

      it('422 do auth (token emitido para outro aplicativo): 401 "Token inválido ou expirado."', async () => {
        fetchMock.mockResolvedValue(resposta(422, { code: 'TOKEN_DE_OUTRO_APLICATIVO' }));
        await expect(comAppId(APP_ID).validarToken('tok')).rejects.toMatchObject(erro('Token inválido ou expirado.', 401));
      });
    });

    it.each([400, 401, 403, 422])('%s do serviço: 401 "Token inválido ou expirado."', async (status) => {
      fetchMock.mockResolvedValue(resposta(status));
      await expect(adapter.validarToken('tok')).rejects.toMatchObject(erro('Token inválido ou expirado.', 401));
    });

    it.each([500, 429])('%s do serviço (5xx ou limite): 503', async (status) => {
      fetchMock.mockResolvedValue(resposta(status));
      await expect(adapter.validarToken('tok')).rejects.toMatchObject(erro('não respondeu', 503));
    });

    it('sem o endereço do serviço (parâmetro vazio): não quebra ao montar a chamada; a falha de rede vira 503', async () => {
      const semEndereco = mockDe<VariaveisAmbienteService>();
      semEndereco.get.mockReturnValue(null);
      fetchMock.mockRejectedValue(new TypeError('Failed to parse URL'));

      await expect(new AutenticacaoAdapter(semEndereco as never).validarToken('tok')).rejects.toMatchObject(erro('não respondeu', 503));
      expect(fetchMock.mock.calls[0][0]).toBe('/api/validar');
    });

    it('serviço fora do ar: 503', async () => {
      fetchMock.mockRejectedValue(new Error('ECONNREFUSED'));
      await expect(adapter.validarToken('tok')).rejects.toMatchObject(erro('não respondeu', 503));
    });
  });
});
