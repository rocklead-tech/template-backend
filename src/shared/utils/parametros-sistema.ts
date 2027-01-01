/**
 * Catálogo de parâmetros do sistema: regras e integrações que mudam sem novo código.
 *
 * - O **catálogo** (chave, grupo, texto da tela, tipo, limites e padrão) fica no código. O shared e cada módulo registram
 *   o que é seu (`registrarParametros`; o módulo usa o arquivo `<modulo>.parametros.ts`).
 * - Precedência (`VariaveisAmbienteService.get`): **ambiente (.env / painel do servidor) → padrão daqui**. Este template
 *   não tem tabela de parâmetros; ao ligar o banco, ver `.claude/docs/ligar-o-banco.md`.
 * - Valores: `trim` em tudo; vazio, só espaço, `undefined`, `null` e os textos "undefined"/"null" viram `null`
 *   (= não definido, segue para a próxima fonte).
 * - Ficam **fora** do catálogo (só no ambiente): chaves de integração, CORS, porta, limites de requisição, banco e a
 *   senha da área interna.
 */

export type TipoParametro = 'inteiro' | 'decimal' | 'texto' | 'url' | 'booleano' | 'opcoes' | 'segredo';

export interface OpcaoParametro {
  valor: string;
  rotulo: string;
}

export interface DefinicaoParametro {
  chave: string;
  grupo: string;
  rotulo: string;
  descricao: string;
  tipo: TipoParametro;
  /** Valor quando não há nada no ambiente. */
  padrao?: string | null;
  min?: number;
  max?: number;
  opcoes?: OpcaoParametro[];
  /** Formato aceito (texto). `mensagemFormato` explica o que digitar. */
  formato?: RegExp;
  mensagemFormato?: string;
  /** Ex.: "KB", "fotos", "R$". */
  unidade?: string;
  /** Segredo: tamanho máximo (padrão 2000) e se aceita espaços e quebras de linha (ex.: um JSON de credencial). */
  tamanhoMax?: number;
  multilinha?: boolean;
}

/** Um grupo da tela, na ordem do campo `ordem` (o shared e cada módulo registram os seus). */
export interface GrupoParametros {
  ordem: number;
  id: string;
  titulo: string;
  descricao: string;
}

/** Grupos registrados, na ordem da tela. Vivo: cresce a cada `registrarParametros`. */
export const GRUPOS_PARAMETROS: GrupoParametros[] = [];
/** Catálogo inteiro (shared + módulos), na ordem de registro. Vivo. */
export const CATALOGO_PARAMETROS: DefinicaoParametro[] = [];
const porChave = new Map<string, DefinicaoParametro>();
export const PARAMETROS_POR_CHAVE: ReadonlyMap<string, DefinicaoParametro> = porChave;

/**
 * Registra grupos e parâmetros do shared ou de um módulo (`<modulo>.parametros.ts`). Chave ou grupo repetido é erro de
 * programação: lança na subida (dois módulos não podem disputar a mesma chave). Parâmetro de um grupo que ninguém
 * registrou também.
 */
export function registrarParametros(grupos: GrupoParametros[], definicoes: DefinicaoParametro[]): void {
  for (const g of grupos) {
    if (GRUPOS_PARAMETROS.some((x) => x.id === g.id)) throw new Error(`Grupo de parâmetros repetido: ${g.id}`);
    GRUPOS_PARAMETROS.push(g);
  }
  GRUPOS_PARAMETROS.sort((a, b) => a.ordem - b.ordem);
  for (const d of definicoes) {
    if (porChave.has(d.chave)) throw new Error(`Parâmetro registrado duas vezes: ${d.chave}`);
    if (!GRUPOS_PARAMETROS.some((g) => g.id === d.grupo)) throw new Error(`Parâmetro ${d.chave} num grupo que não existe: ${d.grupo}`);
    porChave.set(d.chave, d);
    CATALOGO_PARAMETROS.push(d);
  }
}

// ── Shared: o que não é de um módulo (login, endereço do front e o que vale para todos) ──
registrarParametros(
  [
    {
      ordem: 10,
      id: 'servicos',
      titulo: 'Serviços do ecossistema',
      descricao: 'Endereços dos serviços que este backend chama. As chaves de acesso ficam só no servidor.',
    },
    { ordem: 20, id: 'geral', titulo: 'Geral', descricao: 'Endereço público do app e fuso do calendário.' },
  ],
  [
    {
      chave: 'SERVICO_AUTENTICACAO_URL',
      grupo: 'servicos',
      rotulo: 'Serviço de login',
      descricao: 'Endereço do servico-autenticacao, sem /api. Todo acesso confere o login aqui: um endereço errado tira todos do sistema.',
      tipo: 'url',
      padrao: 'http://localhost:3000',
    },
    {
      chave: 'FRONTEND_URL',
      grupo: 'geral',
      rotulo: 'Endereço do app (site)',
      descricao: 'Endereço do front no navegador. Vai nos links gerados pelo backend.',
      tipo: 'url',
      padrao: 'http://localhost:4400',
    },
    {
      chave: 'FUSO_PADRAO',
      grupo: 'geral',
      rotulo: 'Fuso do calendário',
      descricao: 'Fuso IANA usado para "hoje", mês e períodos (ex.: America/Sao_Paulo).',
      tipo: 'texto',
      padrao: 'America/Sao_Paulo',
      formato: /^[A-Za-z_]+\/[A-Za-z_/+-]+$/,
      mensagemFormato: 'Use um fuso IANA, como America/Sao_Paulo.',
    },
  ],
);

/** Vazio, só espaço, undefined, null e os textos "undefined"/"null" viram null; o resto vira texto sem espaços nas pontas. */
export function normalizarValor(valor: unknown): string | null {
  if (valor === null || valor === undefined) return null;
  const texto = String(valor).trim();
  if (!texto || /^(undefined|null)$/i.test(texto)) return null;
  return texto;
}

const VERDADEIROS = ['true', '1', 'sim', 's', 'yes', 'y', 'on'];
const FALSOS = ['false', '0', 'nao', 'não', 'n', 'no', 'off'];

/**
 * Confere o valor contra o catálogo e devolve a forma gravada (decimal com ponto, booleano "true"/"false").
 * `null` é sempre aceito (= voltar ao padrão). Erro: a mensagem para a pessoa.
 */
export function validarParametro(def: DefinicaoParametro, bruto: unknown): { valor: string | null } | { erro: string } {
  const valor = normalizarValor(bruto);
  if (valor === null) return { valor: null };
  const erro = (msg: string) => ({ erro: `${def.rotulo}: ${msg}` });
  const faixa = (n: number) => {
    if (def.min !== undefined && n < def.min) return erro(`o mínimo é ${def.min}.`);
    if (def.max !== undefined && n > def.max) return erro(`o máximo é ${def.max}.`);
    return null;
  };
  switch (def.tipo) {
    case 'inteiro': {
      if (!/^-?\d+$/.test(valor)) return erro('use um número inteiro.');
      const n = Number(valor);
      return faixa(n) ?? { valor: String(n) };
    }
    case 'decimal': {
      if (!/^-?\d+([.,]\d+)?$/.test(valor)) return erro('use um número (ex.: 49,90).');
      const n = Number(valor.replace(',', '.'));
      return faixa(n) ?? { valor: String(n) };
    }
    case 'booleano': {
      const t = valor.toLowerCase();
      if (VERDADEIROS.includes(t)) return { valor: 'true' };
      if (FALSOS.includes(t)) return { valor: 'false' };
      return erro('escolha Sim ou Não.');
    }
    case 'opcoes':
      return def.opcoes?.some((o) => o.valor === valor) ? { valor } : erro('escolha uma das opções da lista.');
    case 'url':
      try {
        const u = new URL(valor);
        if (u.protocol !== 'https:' && u.protocol !== 'http:') return erro('use um endereço http(s).');
        return { valor: valor.replace(/\/+$/, '') };
      } catch {
        return erro('use um endereço completo (ex.: https://...).');
      }
    case 'segredo':
      if (valor.length > (def.tamanhoMax ?? 2000)) return erro('valor longo demais.');
      if (valor.includes('•')) return erro('digite o valor novo (não a máscara).');
      if (!def.multilinha && /\s/.test(valor)) return erro('não pode ter espaços no meio.');
      if (def.formato && !def.formato.test(valor)) return erro(def.mensagemFormato ?? 'formato inválido.');
      return { valor };
    default:
      if (valor.length > 500) return erro('use no máximo 500 caracteres.');
      if (def.formato && !def.formato.test(valor)) return erro(def.mensagemFormato ?? 'formato inválido.');
      return { valor };
  }
}

/** Texto de "sim/não" vindo do .env ou do Joi (true, "true", "1", "sim"...). */
export function ehVerdadeiro(valor: unknown): boolean {
  return VERDADEIROS.includes(
    String(valor ?? '')
      .trim()
      .toLowerCase(),
  );
}

/** Segredo na tela: nunca o valor, só o final, para a pessoa reconhecer qual está gravado. */
export function mascararSegredo(valor: string | null): string | null {
  if (!valor) return null;
  return valor.length >= 12 ? `••••••••${valor.slice(-4)}` : '••••••••';
}
