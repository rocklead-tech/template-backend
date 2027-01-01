import { paraGruposDeParametros, ValorEfetivo } from '@shared/business/converter/parametro-sistema.converter';
import { registrarParametros } from '@shared/utils/parametros-sistema';

// Grupos e parâmetros só deste arquivo, para cobrir o que o catálogo real não tem (segredo, unidade, grupo vazio).
registrarParametros(
  [
    { ordem: 90, id: 'teste-conversor', titulo: 'Teste', descricao: 'Só deste arquivo de teste.' },
    { ordem: 91, id: 'teste-vazio', titulo: 'Vazio', descricao: 'Grupo sem parâmetro.' },
  ],
  [
    { chave: 'TESTE_SEGREDO', grupo: 'teste-conversor', rotulo: 'Chave', descricao: 'Uma credencial.', tipo: 'segredo' },
    {
      chave: 'TESTE_LIMITE',
      grupo: 'teste-conversor',
      rotulo: 'Limite',
      descricao: 'Tamanho.',
      tipo: 'inteiro',
      unidade: 'KB',
      padrao: '512',
    },
  ],
);

/** O converter monta o painel a partir do catálogo e do valor efetivo de cada chave. */
describe('parametro-sistema.converter (paraGruposDeParametros)', () => {
  /** Valor efetivo fixo por chave; o que não estiver aqui vale o padrão do catálogo. */
  const valores = (mapa: Record<string, ValorEfetivo>) => (chave: string) => mapa[chave] ?? { valor: 'padrão', origem: 'padrao' as const };
  const parametro = (grupos: ReturnType<typeof paraGruposDeParametros>, chave: string) =>
    grupos.flatMap((g) => g.parametros).find((p) => p.chave === chave)!;

  it('os grupos saem na ordem da tela, e grupo sem parâmetro não aparece', () => {
    const grupos = paraGruposDeParametros(valores({}));

    expect(grupos.map((g) => g.id)).toEqual(['servicos', 'geral', 'teste-conversor']);
    expect(grupos[2]).toMatchObject({ titulo: 'Teste', descricao: 'Só deste arquivo de teste.' });
  });

  it('parâmetro comum: leva o valor, a origem, o padrão e os textos da tela', () => {
    const grupos = paraGruposDeParametros(valores({ FRONTEND_URL: { valor: 'https://app.exemplo.com', origem: 'ambiente' } }));

    expect(parametro(grupos, 'FRONTEND_URL')).toEqual({
      chave: 'FRONTEND_URL',
      rotulo: 'Endereço do app (site)',
      descricao: 'Endereço do front no navegador. Vai nos links gerados pelo backend.',
      tipo: 'url',
      unidade: null,
      valor: 'https://app.exemplo.com',
      preenchido: true,
      mascara: null,
      origem: 'ambiente',
      padrao: 'http://localhost:4400',
    });
  });

  it('a unidade sai quando o catálogo tem', () => {
    expect(parametro(paraGruposDeParametros(valores({})), 'TESTE_LIMITE').unidade).toBe('KB');
  });

  describe('segredo', () => {
    it('nunca leva o valor: só a máscara com os 4 últimos caracteres', () => {
      const grupos = paraGruposDeParametros(valores({ TESTE_SEGREDO: { valor: 'credencial-secreta-9876', origem: 'ambiente' } }));

      expect(parametro(grupos, 'TESTE_SEGREDO')).toMatchObject({ valor: null, preenchido: true, mascara: '••••••••9876' });
      expect(JSON.stringify(grupos)).not.toContain('credencial-secreta');
    });

    it('segredo curto: só a máscara, sem o final (não entrega quase tudo)', () => {
      const grupos = paraGruposDeParametros(valores({ TESTE_SEGREDO: { valor: 'curto', origem: 'ambiente' } }));

      expect(parametro(grupos, 'TESTE_SEGREDO').mascara).toBe('••••••••');
    });

    it('segredo não definido: sem máscara, não preenchido e sem padrão', () => {
      const grupos = paraGruposDeParametros(valores({ TESTE_SEGREDO: { valor: null, origem: 'vazio' } }));

      expect(parametro(grupos, 'TESTE_SEGREDO')).toMatchObject({
        valor: null,
        preenchido: false,
        mascara: null,
        origem: 'vazio',
        padrao: null,
      });
    });
  });
});
