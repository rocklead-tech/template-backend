import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { VariaveisAmbienteService } from '@shared/business/service/variaveis-ambiente.service';
import { registrarParametros } from '@shared/utils/parametros-sistema';
import { mockDe } from '../../util/mock';

// Um segredo só deste arquivo (o catálogo real não tem nenhum): o painel nunca pode mostrar o valor dele.
registrarParametros(
  [{ ordem: 90, id: 'teste-variaveis', titulo: 'Teste', descricao: 'Só deste arquivo de teste.' }],
  [{ chave: 'SEGREDO_DE_TESTE', grupo: 'teste-variaveis', rotulo: 'Segredo', descricao: 'd', tipo: 'segredo' }],
);

/**
 * VariaveisAmbienteService: a única porta de leitura das variáveis. Ordem: ambiente (.env, painel do servidor) e, sem
 * ele, o padrão do catálogo. O valor do ambiente passa pela mesma validação do catálogo.
 */
describe('VariaveisAmbienteService', () => {
  let ambiente: Record<string, unknown>;
  let aviso: jest.SpyInstance;
  let variaveis: VariaveisAmbienteService;

  beforeEach(() => {
    ambiente = {};
    aviso = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    const config = mockDe<ConfigService>();
    config.get.mockImplementation((chave: string) => ambiente[chave]);
    variaveis = new VariaveisAmbienteService(config as never);
  });

  describe('get: parâmetro do catálogo', () => {
    it('sem nada no ambiente, vale o padrão do catálogo', () => {
      expect(variaveis.get('FRONTEND_URL')).toBe('http://localhost:4400');
    });

    it('o valor do ambiente vale mais que o padrão', () => {
      ambiente.FRONTEND_URL = 'https://app.exemplo.com';

      expect(variaveis.get('FRONTEND_URL')).toBe('https://app.exemplo.com');
    });

    it('o valor do ambiente sai normalizado pelo catálogo: sem espaços nas pontas e, na URL, sem a barra final', () => {
      ambiente.FRONTEND_URL = '  https://app.exemplo.com/  ';

      expect(variaveis.get('FRONTEND_URL')).toBe('https://app.exemplo.com');
    });

    it.each([[''], ['   '], ['undefined'], ['null'], [null], [undefined]])(
      'ambiente %p conta como não definido: vale o padrão',
      (valor) => {
        ambiente.FUSO_PADRAO = valor;

        expect(variaveis.get('FUSO_PADRAO')).toBe('America/Sao_Paulo');
      },
    );
  });

  describe('get: valor do ambiente fora do formato', () => {
    it('é ignorado e vale o padrão', () => {
      ambiente.SERVICO_AUTENTICACAO_URL = 'ftp://auth';

      expect(variaveis.get('SERVICO_AUTENTICACAO_URL')).toBe('http://localhost:3000');
    });

    it('avisa no log uma vez só por chave, mesmo lido muitas vezes', () => {
      ambiente.FUSO_PADRAO = 'fuso errado';
      ambiente.FRONTEND_URL = 'nao-e-url';

      variaveis.get('FUSO_PADRAO');
      variaveis.get('FUSO_PADRAO');
      variaveis.get('FRONTEND_URL');

      expect(aviso).toHaveBeenCalledTimes(2);
      expect(aviso).toHaveBeenCalledWith('FUSO_PADRAO no ambiente está fora do formato e foi ignorada (vale o padrão).');
      expect(aviso).toHaveBeenCalledWith('FRONTEND_URL no ambiente está fora do formato e foi ignorada (vale o padrão).');
    });

    it('o aviso não mostra o valor errado (pode ser um segredo digitado no lugar errado)', () => {
      ambiente.FUSO_PADRAO = 'valor-confidencial fora';

      variaveis.get('FUSO_PADRAO');

      expect(String(aviso.mock.calls[0][0])).not.toContain('valor-confidencial');
    });
  });

  describe('get: variável fora do catálogo (chaves de integração, infraestrutura)', () => {
    it('vale o valor do ambiente, só com o trim', () => {
      ambiente.SERVICO_TEMPLATE_API_KEY = '  tpl_chave  ';

      expect(variaveis.get('SERVICO_TEMPLATE_API_KEY')).toBe('tpl_chave');
    });

    it('sem valor no ambiente é null (não há padrão)', () => {
      expect(variaveis.get('SERVICO_TEMPLATE_API_KEY')).toBeNull();
    });
  });

  describe('listar (painel de parâmetros)', () => {
    /** O parâmetro da lista, pela chave. */
    const parametro = (chave: string) =>
      variaveis
        .listar()
        .flatMap((g) => g.parametros)
        .find((p) => p.chave === chave);

    it('traz os grupos do catálogo, cada um com os seus parâmetros', () => {
      const grupos = variaveis.listar();

      expect(grupos.map((g) => g.id)).toEqual(['servicos', 'geral', 'teste-variaveis']);
      expect(grupos[0].parametros.map((p) => p.chave)).toEqual(['SERVICO_AUTENTICACAO_URL', 'SERVICO_TEMPLATE_URL']);
    });

    it('mostra o valor que está valendo e de onde ele vem', () => {
      ambiente.FRONTEND_URL = 'https://app.exemplo.com';
      ambiente.FUSO_PADRAO = 'fuso errado';

      expect(parametro('FRONTEND_URL')).toMatchObject({ valor: 'https://app.exemplo.com', origem: 'ambiente' });
      expect(parametro('FUSO_PADRAO')).toMatchObject({ valor: 'America/Sao_Paulo', origem: 'padrao' });
    });

    it('segredo: nunca o valor, só a máscara com o final', () => {
      ambiente.SEGREDO_DE_TESTE = 'segredo-muito-longo-1234';

      expect(parametro('SEGREDO_DE_TESTE')).toMatchObject({ valor: null, preenchido: true, mascara: '••••••••1234', origem: 'ambiente' });
      expect(JSON.stringify(variaveis.listar())).not.toContain('segredo-muito-longo');
    });

    it('sem ambiente nem padrão: vazio', () => {
      expect(parametro('SEGREDO_DE_TESTE')).toMatchObject({ valor: null, preenchido: false, mascara: null, origem: 'vazio' });
    });
  });
});
