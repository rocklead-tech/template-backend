import {
  CATALOGO_PARAMETROS,
  DefinicaoParametro,
  ehVerdadeiro,
  GRUPOS_PARAMETROS,
  mascararSegredo,
  normalizarValor,
  PARAMETROS_POR_CHAVE,
  registrarParametros,
  validarParametro,
} from '@shared/utils/parametros-sistema';

const def = (extra: Partial<DefinicaoParametro>): DefinicaoParametro => ({
  chave: 'X',
  grupo: 'geral',
  rotulo: 'Campo',
  descricao: 'd',
  tipo: 'texto',
  ...extra,
});

describe('catálogo de parâmetros', () => {
  it('tem os grupos do shared, na ordem da tela', () => {
    expect(GRUPOS_PARAMETROS.map((g) => g.id)).toEqual(['servicos', 'geral']);
  });

  it('cada parâmetro está num grupo que existe e a chave não se repete', () => {
    const grupos = new Set(GRUPOS_PARAMETROS.map((g) => g.id));
    expect(CATALOGO_PARAMETROS.every((d) => grupos.has(d.grupo))).toBe(true);
    expect(new Set(CATALOGO_PARAMETROS.map((d) => d.chave)).size).toBe(CATALOGO_PARAMETROS.length);
    expect(PARAMETROS_POR_CHAVE.get('FRONTEND_URL')).toMatchObject({ tipo: 'url', padrao: 'http://localhost:4400' });
  });

  it('registrar grupo repetido, chave repetida ou grupo inexistente é erro de programação', () => {
    expect(() => registrarParametros([{ ordem: 1, id: 'geral', titulo: 't', descricao: 'd' }], [])).toThrow('Grupo de parâmetros repetido');
    expect(() => registrarParametros([], [def({ chave: 'FUSO_PADRAO' })])).toThrow('registrado duas vezes');
    expect(() => registrarParametros([], [def({ chave: 'NOVA_CHAVE_X', grupo: 'nao-existe' })])).toThrow('num grupo que não existe');
  });
});

describe('normalizarValor', () => {
  it.each([
    [null, null],
    [undefined, null],
    ['', null],
    ['   ', null],
    ['null', null],
    ['UNDEFINED', null],
    ['  abc  ', 'abc'],
    [12, '12'],
  ])('%p vira %p', (entrada, esperado) => {
    expect(normalizarValor(entrada)).toBe(esperado);
  });
});

describe('validarParametro', () => {
  it('vazio é sempre aceito (volta ao padrão)', () => {
    expect(validarParametro(def({ tipo: 'inteiro' }), '  ')).toEqual({ valor: null });
  });

  describe('inteiro', () => {
    const d = def({ tipo: 'inteiro', min: 50, max: 10240 });
    it('aceita dentro da faixa', () => expect(validarParametro(d, '2048')).toEqual({ valor: '2048' }));
    it('recusa texto, abaixo do mínimo e acima do máximo', () => {
      expect(validarParametro(d, '2,5')).toEqual({ erro: 'Campo: use um número inteiro.' });
      expect(validarParametro(d, '49')).toEqual({ erro: 'Campo: o mínimo é 50.' });
      expect(validarParametro(d, '10241')).toEqual({ erro: 'Campo: o máximo é 10240.' });
    });
  });

  describe('decimal', () => {
    const d = def({ tipo: 'decimal', min: 0 });
    it('aceita vírgula e ponto e grava com ponto', () => {
      expect(validarParametro(d, '49,90')).toEqual({ valor: '49.9' });
      expect(validarParametro(d, '0.075')).toEqual({ valor: '0.075' });
    });
    it('recusa texto e negativo', () => {
      expect(validarParametro(d, 'abc')).toEqual({ erro: 'Campo: use um número (ex.: 49,90).' });
      expect(validarParametro(d, '-1')).toEqual({ erro: 'Campo: o mínimo é 0.' });
    });
  });

  describe('booleano', () => {
    it('normaliza sim/não', () => {
      expect(validarParametro(def({ tipo: 'booleano' }), 'Sim')).toEqual({ valor: 'true' });
      expect(validarParametro(def({ tipo: 'booleano' }), 'off')).toEqual({ valor: 'false' });
    });
    it('recusa outro texto', () => expect(validarParametro(def({ tipo: 'booleano' }), 'talvez')).toEqual({ erro: 'Campo: escolha Sim ou Não.' }));
  });

  describe('opcoes', () => {
    const d = def({ tipo: 'opcoes', opcoes: [{ valor: 'a', rotulo: 'A' }] });
    it('aceita uma da lista', () => expect(validarParametro(d, 'a')).toEqual({ valor: 'a' }));
    it('recusa fora da lista', () => expect(validarParametro(d, 'b')).toEqual({ erro: 'Campo: escolha uma das opções da lista.' }));
  });

  describe('url', () => {
    it('aceita http(s) e tira a barra do fim', () => {
      expect(validarParametro(def({ tipo: 'url' }), 'https://x.com/api//')).toEqual({ valor: 'https://x.com/api' });
    });
    it('recusa protocolo que não é http(s) e texto sem endereço', () => {
      expect(validarParametro(def({ tipo: 'url' }), 'ftp://x.com')).toEqual({ erro: 'Campo: use um endereço http(s).' });
      expect(validarParametro(def({ tipo: 'url' }), 'x.com')).toEqual({ erro: 'Campo: use um endereço completo (ex.: https://...).' });
    });
  });

  describe('texto', () => {
    it('aceita texto simples', () => expect(validarParametro(def({}), 'ola')).toEqual({ valor: 'ola' }));
    it('recusa texto acima de 500 caracteres', () => {
      expect(validarParametro(def({}), 'a'.repeat(501))).toEqual({ erro: 'Campo: use no máximo 500 caracteres.' });
    });
    it('confere o formato e usa a mensagem do catálogo', () => {
      const d = def({ formato: /^\d+$/, mensagemFormato: 'só dígitos' });
      expect(validarParametro(d, '123')).toEqual({ valor: '123' });
      expect(validarParametro(d, 'abc')).toEqual({ erro: 'Campo: só dígitos' });
      expect(validarParametro(def({ formato: /^\d+$/ }), 'abc')).toEqual({ erro: 'Campo: formato inválido.' });
    });
  });

  describe('segredo', () => {
    it('aceita sem espaços e recusa com espaço no meio', () => {
      expect(validarParametro(def({ tipo: 'segredo' }), 'abc123')).toEqual({ valor: 'abc123' });
      expect(validarParametro(def({ tipo: 'segredo' }), 'abc 123')).toEqual({ erro: 'Campo: não pode ter espaços no meio.' });
    });
    it('recusa a máscara colada de volta', () => {
      expect(validarParametro(def({ tipo: 'segredo' }), '••••••••abcd')).toEqual({ erro: 'Campo: digite o valor novo (não a máscara).' });
    });
    it('respeita o tamanho máximo (padrão 2000; o do catálogo, quando houver)', () => {
      expect(validarParametro(def({ tipo: 'segredo' }), 'a'.repeat(2001))).toEqual({ erro: 'Campo: valor longo demais.' });
      expect(validarParametro(def({ tipo: 'segredo', tamanhoMax: 10 }), 'a'.repeat(11))).toEqual({ erro: 'Campo: valor longo demais.' });
      expect(validarParametro(def({ tipo: 'segredo', tamanhoMax: 10 }), 'a'.repeat(10))).toEqual({ valor: 'a'.repeat(10) });
    });
    it('multilinha aceita espaços e quebras de linha', () => {
      const d = def({ tipo: 'segredo', multilinha: true });
      expect(validarParametro(d, '{\n "a": 1\n}')).toEqual({ valor: '{\n "a": 1\n}' });
    });
    it('confere o formato (uma credencial precisa ser um JSON entre chaves)', () => {
      const d = def({
        tipo: 'segredo',
        multilinha: true,
        tamanhoMax: 8000,
        formato: /^\s*\{[\s\S]*\}\s*$/,
        mensagemFormato: 'Cole o conteúdo JSON completo (começa com { e termina com }).',
      });
      expect(validarParametro(d, '{\n "project_id": "p"\n}')).toEqual({ valor: '{\n "project_id": "p"\n}' });
      expect(validarParametro(d, 'não é json')).toEqual({ erro: `${d.rotulo}: ${d.mensagemFormato}` });
      expect(validarParametro(d, `{${'a'.repeat(8000)}}`)).toEqual({ erro: `${d.rotulo}: valor longo demais.` });
    });
    it('formato sem mensagem usa o texto padrão', () => {
      expect(validarParametro(def({ tipo: 'segredo', formato: /^x/ }), 'abc')).toEqual({ erro: 'Campo: formato inválido.' });
    });
  });
});

describe('ehVerdadeiro e mascararSegredo', () => {
  it.each([[true, true], ['true', true], [' SIM ', true], ['1', true], ['false', false], [null, false], ['talvez', false]])(
    'ehVerdadeiro(%p) = %p',
    (entrada, esperado) => expect(ehVerdadeiro(entrada)).toBe(esperado),
  );

  it('mascara só o final do segredo, e nada quando não há valor', () => {
    expect(mascararSegredo(null)).toBeNull();
    expect(mascararSegredo('curto')).toBe('••••••••');
    expect(mascararSegredo('123456789012abcd')).toBe('••••••••abcd');
  });
});
