/**
 * Ids públicos: o id sequencial do banco nunca sai cru para o front. Arquivo idêntico em todo backend (BFF) de
 * aplicativo (`src/shared/ids-publicos/`); entre serviços os ids seguem como estão. Regras: skill
 * `arquitetura-backend`, seção 5.1, do claude-sdd.
 *
 * Cifra: AES-256 num bloco só (16 bytes = 8 do id + 8 de uma marca fixa), em base64url: 22 caracteres. É
 * determinística (o mesmo id dá sempre o mesmo texto, então rota, cache e comparação no front funcionam) e não dá
 * para chutar: sem a chave, um texto que decifre com a marca certa tem chance de 1 em 2^64. A chave
 * (`ID_PUBLICO_CHAVE`, 64 hexadecimais) fica só no backend; trocá-la invalida todos os links já gerados.
 */
import { HttpException } from '@nestjs/common';
import { Cipher, Decipher, createCipheriv, createDecipheriv } from 'crypto';

/** Token de injeção da instância de `CifraIds` (cada backend registra com a chave do ambiente). */
export const CIFRA_IDS = Symbol('CIFRA_IDS');

/**
 * Chave da requisição que o interceptor marca: o `Set` dos campos ignorados, ou `false` na rota com `@SemCifraIds()`.
 * O filtro de exceção cifra os extras do erro com o `Set`; sem marca (o erro veio antes do interceptor, ex.: no
 * interceptor de autenticação), cifra sem ignorar nada; com `false`, não cifra.
 */
export const IDS_PUBLICOS_REQUISICAO = '__idsPublicosIgnorar';

const ALGORITMO = 'aes-256-ecb';
const MARCA = Buffer.from('rl-id-v1', 'ascii');
const FORMATO = /^[A-Za-z0-9_-]{22}$/;
const SO_DIGITOS = /^\d+$/;

/**
 * O campo carrega id? `id`, `ids`, terminado em `Id`/`Ids` (`autorId`, `conteudoIds`) ou começado por `id`/`ids` e
 * maiúscula (`idConteudo`, `idsConteudos`). `idade`, `uuid`, `pago` e `numeroOs` não são.
 */
export function ehCampoDeId(campo: string): boolean {
  return campo === 'id' || campo === 'ids' || /^[a-z][A-Za-z0-9]*Ids?$/.test(campo) || /^ids?[A-Z]/.test(campo);
}

/** 400 `ID_INVALIDO`: id cru (número), texto que parece id público mas não decifra, ou id fora do formato. */
export function idInvalido(campo: string): HttpException {
  return new HttpException({ mensagem: `Identificador inválido (${campo}).`, code: 'ID_INVALIDO' }, 400);
}

export class CifraIds {
  /**
   * Criados uma vez e reaproveitados em todo id (preparar a chave é a parte cara; reaproveitar é ~4x mais rápido).
   * Seguro porque é ECB sem preenchimento num bloco de 16 bytes: cada `update` devolve o bloco na hora, sem estado
   * entre um id e outro, e o `final()` nunca é chamado. O Node roda um `update` de cada vez, então não há disputa.
   */
  private readonly cifra: Cipher;
  private readonly decifra: Decipher;

  constructor(chaveHex: string | undefined | null) {
    if (!chaveHex || !/^[0-9a-fA-F]{64}$/.test(chaveHex)) {
      throw new Error('ID_PUBLICO_CHAVE ausente ou inválida: use 64 caracteres hexadecimais (openssl rand -hex 32).');
    }
    const chave = Buffer.from(chaveHex, 'hex');
    this.cifra = createCipheriv(ALGORITMO, chave, null).setAutoPadding(false);
    this.decifra = createDecipheriv(ALGORITMO, chave, null).setAutoPadding(false);
  }

  /** Id do banco → texto público de 22 caracteres. */
  cifrar(id: number): string {
    if (!Number.isSafeInteger(id) || id < 0) throw new Error(`Id não cifrável: ${id}`);
    const bloco = Buffer.alloc(16);
    bloco.writeBigUInt64BE(BigInt(id), 0);
    MARCA.copy(bloco, 8);
    return this.cifra.update(bloco).toString('base64url');
  }

  /** Texto público → id do banco; `null` se não for um id público válido desta chave (nunca lança). */
  decifrar(texto: string): number | null {
    if (typeof texto !== 'string' || !FORMATO.test(texto)) return null;
    const bytes = Buffer.from(texto, 'base64url');
    // Só a forma canônica: o último caractere tem bits sobrando, e dois textos não podem valer o mesmo id.
    if (bytes.length !== 16 || bytes.toString('base64url') !== texto) return null;
    const bloco = this.decifra.update(bytes);
    if (!bloco.subarray(8).equals(MARCA)) return null;
    const id = bloco.readBigUInt64BE(0);
    return id > BigInt(Number.MAX_SAFE_INTEGER) ? null : Number(id);
  }

  /**
   * Resposta → front: devolve uma cópia com os campos de id cifrados (número inteiro ou texto só de dígitos, solto
   * ou em lista). Texto que não é só dígitos (UUID, código) fica como está. `ignorar`: campos que não são id do
   * banco (ex.: um número de outro sistema).
   */
  cifrarSaida<T>(valor: T, ignorar: ReadonlySet<string> = new Set()): T {
    return this.saida(valor, ignorar, new WeakSet()) as T;
  }

  /**
   * Entrada do front (params, query, corpo), no lugar: campos de id com texto público viram número.
   * - nulo, `undefined` ou `''`: ficam;
   * - número ou texto só de dígitos (id cru): 400 `ID_INVALIDO`;
   * - texto de 22 caracteres que não decifra (adulterado ou de outra chave): 400 `ID_INVALIDO`;
   * - outro texto (UUID, código): fica, e a validação do DTO decide;
   * - lista: item a item; na query, `ids=a,b` (separado por vírgula) volta como `1,2`.
   */
  decifrarEntrada(alvo: unknown, ignorar: ReadonlySet<string> = new Set()): void {
    this.entrada(alvo, ignorar, new WeakSet());
  }

  private saida(valor: unknown, ignorar: ReadonlySet<string>, vistos: WeakSet<object>): unknown {
    if (valor === null || typeof valor !== 'object') return valor;
    if (valor instanceof Date || Buffer.isBuffer(valor) || ArrayBuffer.isView(valor)) return valor;
    if (vistos.has(valor)) return valor;
    vistos.add(valor);
    if (Array.isArray(valor)) return valor.map((item) => this.saida(item, ignorar, vistos));
    const comoJson = (valor as { toJSON?: () => unknown }).toJSON;
    if (typeof comoJson === 'function') return this.saida(comoJson.call(valor), ignorar, vistos);
    const copia: Record<string, unknown> = {};
    for (const [campo, item] of Object.entries(valor)) {
      copia[campo] = ehCampoDeId(campo) && !ignorar.has(campo) ? this.cifrarValor(item, ignorar, vistos) : this.saida(item, ignorar, vistos);
    }
    return copia;
  }

  private cifrarValor(item: unknown, ignorar: ReadonlySet<string>, vistos: WeakSet<object>): unknown {
    if (typeof item === 'number') return Number.isSafeInteger(item) && item >= 0 ? this.cifrar(item) : item;
    if (typeof item === 'string') return SO_DIGITOS.test(item) && Number.isSafeInteger(Number(item)) ? this.cifrar(Number(item)) : item;
    if (Array.isArray(item)) return item.map((i) => this.cifrarValor(i, ignorar, vistos));
    return this.saida(item, ignorar, vistos);
  }

  private entrada(alvo: unknown, ignorar: ReadonlySet<string>, vistos: WeakSet<object>): void {
    if (alvo === null || typeof alvo !== 'object' || Buffer.isBuffer(alvo) || vistos.has(alvo)) return;
    vistos.add(alvo);
    if (Array.isArray(alvo)) {
      alvo.forEach((item) => this.entrada(item, ignorar, vistos));
      return;
    }
    const objeto = alvo as Record<string, unknown>;
    for (const campo of Object.keys(objeto)) {
      if (ehCampoDeId(campo) && !ignorar.has(campo)) objeto[campo] = this.decifrarValor(objeto[campo], campo, ignorar, vistos);
      else this.entrada(objeto[campo], ignorar, vistos);
    }
  }

  private decifrarValor(item: unknown, campo: string, ignorar: ReadonlySet<string>, vistos: WeakSet<object>): unknown {
    if (item === null || item === undefined || item === '') return item;
    if (typeof item === 'number') throw idInvalido(campo);
    if (typeof item === 'string') {
      if (item.includes(',')) return item.split(',').map((parte) => this.decifrarTexto(parte.trim(), campo)).join(',');
      return this.decifrarTexto(item, campo);
    }
    if (Array.isArray(item)) return item.map((i) => this.decifrarValor(i, campo, ignorar, vistos));
    this.entrada(item, ignorar, vistos);
    return item;
  }

  private decifrarTexto(texto: string, campo: string): unknown {
    if (texto === '') return texto;
    if (SO_DIGITOS.test(texto)) throw idInvalido(campo);
    const id = this.decifrar(texto);
    if (id !== null) return id;
    if (FORMATO.test(texto)) throw idInvalido(campo);
    return texto;
  }
}
