import type { FastifyReply, FastifyRequest } from 'fastify';
import { PainelParametrosController } from '@shared/controller/paginas/painel-parametros.controller';
import { VariaveisAmbienteService } from '@shared/business/service/variaveis-ambiente.service';
import { GrupoParametrosResponse } from '@shared/controller/response/parametro-sistema/grupo-parametros.response';
import { ParametroSistemaResponse } from '@shared/controller/response/parametro-sistema/parametro-sistema.response';
import { AcessoInternoUtil } from '../../../src/interno/acesso-interno.util';
import { mockDe, Mockado } from '../../util/mock';

/** Resposta do Fastify que guarda o que o controller mandou (status, cabeçalhos, tipo e corpo). */
function respostaFalsa() {
  const enviado: { status?: number; cabecalhos: Record<string, string>; tipo?: string; corpo?: unknown } = { cabecalhos: {} };
  const reply = {
    code: (status: number) => ((enviado.status = status), reply),
    header: (nome: string, valor: string) => ((enviado.cabecalhos[nome] = valor), reply),
    type: (tipo: string) => ((enviado.tipo = tipo), reply),
    send: (corpo: unknown) => ((enviado.corpo = corpo), reply),
  };
  return { reply: reply as unknown as FastifyReply, enviado };
}

const parametroDe = (extra: Partial<ParametroSistemaResponse>): ParametroSistemaResponse => ({
  chave: 'FRONTEND_URL',
  rotulo: 'Endereço do app',
  descricao: 'Vai nos links.',
  tipo: 'url',
  unidade: null,
  valor: 'http://localhost:4400',
  preenchido: true,
  mascara: null,
  origem: 'padrao',
  padrao: 'http://localhost:4400',
  ...extra,
});

/** Painel interno `/paginas/parametros`: só leitura, protegido pelo login interno (não pelo JWT). */
describe('PainelParametrosController', () => {
  let variaveis: Mockado<VariaveisAmbienteService>;
  let controller: PainelParametrosController;
  const requisicao = {} as FastifyRequest;

  /** Abre o painel com estes grupos e devolve o HTML. */
  const abrir = (grupos: GrupoParametrosResponse[]) => {
    variaveis.listar.mockReturnValue(grupos);
    const { reply, enviado } = respostaFalsa();
    controller.ver(requisicao, reply);
    return { html: String(enviado.corpo), enviado };
  };
  const grupoCom = (...parametros: ParametroSistemaResponse[]): GrupoParametrosResponse[] => [
    { id: 'geral', titulo: 'Geral', descricao: 'Endereços.', parametros },
  ];

  beforeEach(() => {
    variaveis = mockDe<VariaveisAmbienteService>();
    controller = new PainelParametrosController(variaveis as never);
    jest.spyOn(AcessoInternoUtil, 'autenticado').mockReturnValue({ usuario: 'admin' });
  });

  it('sem o login interno: 401 em JSON, sem listar nada', () => {
    jest.spyOn(AcessoInternoUtil, 'autenticado').mockReturnValue(null);
    const { reply, enviado } = respostaFalsa();

    controller.ver(requisicao, reply);

    expect(enviado.status).toBe(401);
    expect(enviado.corpo).toEqual({ dados: [], mensagem: 'Acesso interno não autenticado.' });
    expect(variaveis.listar).not.toHaveBeenCalled();
  });

  it('com o login interno: 200, HTML sem cache, com os grupos e os parâmetros', () => {
    const { html, enviado } = abrir(grupoCom(parametroDe({})));

    expect(enviado.status).toBe(200);
    expect(enviado.tipo).toBe('text/html; charset=utf-8');
    expect(enviado.cabecalhos['cache-control']).toBe('no-store');
    expect(html).toContain('Parâmetros do sistema');
    expect(html).toContain('<h3>Geral</h3>');
    expect(html).toContain('<code>FRONTEND_URL</code>');
    expect(html).toContain('http://localhost:4400');
  });

  it('segredo: mostra só a máscara, nunca o valor', () => {
    const { html } = abrir(grupoCom(parametroDe({ chave: 'CHAVE', tipo: 'segredo', valor: 'nao-deve-aparecer', mascara: '••••••••1234' })));

    expect(html).toContain('••••••••1234');
    expect(html).not.toContain('nao-deve-aparecer');
  });

  it('valor com unidade sai com a unidade ao lado', () => {
    const { html } = abrir(grupoCom(parametroDe({ tipo: 'inteiro', valor: '512', unidade: 'KB', padrao: '512' })));

    expect(html).toContain('512 KB');
  });

  it('sem valor nem padrão: "(não definido)", origem em destaque e "sem padrão"', () => {
    const { html } = abrir(grupoCom(parametroDe({ valor: null, preenchido: false, origem: 'vazio', padrao: null })));

    expect(html).toContain('(não definido)');
    expect(html).toContain('class="selo aviso">vazio');
    expect(html).toContain('Padrão: sem padrão');
  });

  it('segredo não definido também é "(não definido)"', () => {
    const { html } = abrir(grupoCom(parametroDe({ tipo: 'segredo', valor: null, mascara: null, origem: 'vazio', padrao: null })));

    expect(html).toContain('(não definido)');
  });

  it('os textos vão escapados (HTML do catálogo ou do ambiente não vira marcação)', () => {
    const { html } = abrir(grupoCom(parametroDe({ valor: '<script>alert(1)</script>', rotulo: 'A & B' })));

    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('A &amp; B');
  });
});
