import { HttpException } from '@nestjs/common';
import { CifraIds, ehCampoDeId, idInvalido } from '@shared/ids-publicos/cifra-ids';

const CHAVE = '1fae5ac1407d0a35a7f23a7c0e1d14e37ca3990b4e89f5ac83448b6787dd717c';
const OUTRA_CHAVE = 'a'.repeat(64);

function codigoDoErro(acao: () => void): { status: number; corpo: any } {
  try {
    acao();
  } catch (e) {
    const http = e as HttpException;
    return { status: http.getStatus(), corpo: http.getResponse() };
  }
  throw new Error('Esperava uma exceção');
}

describe('CifraIds', () => {
  const cifra = new CifraIds(CHAVE);

  describe('chave', () => {
    it.each([[undefined], [null], [''], ['abc'], ['z'.repeat(64)], ['a'.repeat(63)], ['a'.repeat(65)]])('lança com a chave %p', (chave) => {
      expect(() => new CifraIds(chave as string)).toThrow('ID_PUBLICO_CHAVE ausente ou inválida');
    });

    it('aceita 64 hexadecimais, maiúsculas ou minúsculas', () => {
      expect(() => new CifraIds('A'.repeat(64))).not.toThrow();
      expect(() => new CifraIds(CHAVE)).not.toThrow();
    });
  });

  describe('cifrar', () => {
    it('gera 22 caracteres base64url, determinístico', () => {
      const texto = cifra.cifrar(12);
      expect(texto).toMatch(/^[A-Za-z0-9_-]{22}$/);
      expect(cifra.cifrar(12)).toBe(texto);
    });

    it('ids diferentes dão textos diferentes', () => {
      expect(cifra.cifrar(12)).not.toBe(cifra.cifrar(13));
    });

    it('chaves diferentes dão textos diferentes', () => {
      expect(new CifraIds(OUTRA_CHAVE).cifrar(12)).not.toBe(cifra.cifrar(12));
    });

    it.each([[-1], [1.5], [NaN], [Number.MAX_SAFE_INTEGER + 1]])('recusa o id %p', (id) => {
      expect(() => cifra.cifrar(id)).toThrow('Id não cifrável');
    });
  });

  describe('decifrar', () => {
    it.each([[0], [1], [12], [Number.MAX_SAFE_INTEGER]])('ida e volta do id %p', (id) => {
      expect(cifra.decifrar(cifra.cifrar(id))).toBe(id);
    });

    it.each([[''], ['abc'], ['12'], ['isto-nao-e-um-id-publico'], ['12345678-1234-1234-1234-123456789012'], ['CeDRPWW-qTQ08RG9FgedR*']])(
      'devolve null para o texto fora do formato %p',
      (texto) => {
        expect(cifra.decifrar(texto)).toBeNull();
      },
    );

    it('devolve null para quem não é texto', () => {
      expect(cifra.decifrar(12 as unknown as string)).toBeNull();
    });

    it('devolve null para a forma não canônica (último caractere com bits sobrando)', () => {
      const texto = cifra.cifrar(12);
      const alfabeto = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
      // O 22º caractere só usa 2 bits; outro caractere com os mesmos 2 bits altos decodifica nos mesmos bytes.
      const indice = alfabeto.indexOf(texto[21]);
      const irmao = alfabeto[indice ^ 1];
      expect(cifra.decifrar(texto.slice(0, 21) + irmao)).toBeNull();
    });

    it('devolve null para o texto adulterado', () => {
      const texto = cifra.cifrar(12);
      const adulterado = (texto[0] === 'A' ? 'B' : 'A') + texto.slice(1);
      expect(cifra.decifrar(adulterado)).toBeNull();
    });

    it('devolve null para o texto de outra chave', () => {
      expect(cifra.decifrar(new CifraIds(OUTRA_CHAVE).cifrar(12))).toBeNull();
    });

    it('devolve null para o valor acima de MAX_SAFE_INTEGER', () => {
      // Texto montado com a mesma chave: bloco de 8 bytes com o valor grande + a marca.
      const { createCipheriv } = jest.requireActual('crypto') as typeof import('crypto');
      const bloco = Buffer.alloc(16);
      bloco.writeBigUInt64BE(BigInt(Number.MAX_SAFE_INTEGER) + 1n, 0);
      Buffer.from('rl-id-v1', 'ascii').copy(bloco, 8);
      const c = createCipheriv('aes-256-ecb', Buffer.from(CHAVE, 'hex'), null);
      c.setAutoPadding(false);
      const texto = Buffer.concat([c.update(bloco), c.final()]).toString('base64url');
      expect(cifra.decifrar(texto)).toBeNull();
    });
  });

  describe('ehCampoDeId', () => {
    it.each(['id', 'ids', 'donoId', 'itemIds', 'idItem', 'idsItens', 'usuarioId'])('%s é campo de id', (campo) => {
      expect(ehCampoDeId(campo)).toBe(true);
    });

    // Resultado real: 'Id' (maiúsculo), 'ID' e 'identidade' não são campo de id; id/ids só em minúsculas.
    it.each(['idade', 'uuid', 'numeroOs', 'pago', 'Id', 'ID', 'identidade', 'idealizador', 'valido', 'nome'])('%s não é campo de id', (campo) => {
      expect(ehCampoDeId(campo)).toBe(false);
    });
  });

  describe('idInvalido', () => {
    it('é um 400 com code ID_INVALIDO e o campo na mensagem', () => {
      const e = idInvalido('itemId');
      expect(e.getStatus()).toBe(400);
      expect(e.getResponse()).toEqual({ mensagem: 'Identificador inválido (itemId).', code: 'ID_INVALIDO' });
    });
  });

  describe('cifrarSaida', () => {
    const c12 = cifra.cifrar(12);
    const c7 = cifra.cifrar(7);

    it('cifra o id no objeto, aninhado e em listas de objetos', () => {
      const saida = cifra.cifrarSaida({ id: 12, nome: 'x', dono: { id: 7, itens: [{ id: 12, quantidade: 3 }] } });
      expect(saida).toEqual({ id: c12, nome: 'x', dono: { id: c7, itens: [{ id: c12, quantidade: 3 }] } });
    });

    it('cifra listas de id e a lista na raiz', () => {
      expect(cifra.cifrarSaida({ itemIds: [12, 7] })).toEqual({ itemIds: [c12, c7] });
      expect(cifra.cifrarSaida([{ id: 12 }])).toEqual([{ id: c12 }]);
    });

    it('cifra o texto só de dígitos (bigint do pg) no campo de id e deixa o de outro campo', () => {
      expect(cifra.cifrarSaida({ id: '12', total: '12' })).toEqual({ id: c12, total: '12' });
    });

    it('deixa intactos o UUID, o texto não numérico e os números inválidos num campo de id', () => {
      const uuid = '123e4567-e89b-12d3-a456-426614174000';
      expect(cifra.cifrarSaida({ id: uuid, autorId: 'abc', paiId: 1.5, tioId: -3 })).toEqual({ id: uuid, autorId: 'abc', paiId: 1.5, tioId: -3 });
    });

    it('não cifra número em campo que não é de id', () => {
      expect(cifra.cifrarSaida({ idade: 12, numeroOs: 12 })).toEqual({ idade: 12, numeroOs: 12 });
    });

    it('mantém Date, Buffer, null e undefined', () => {
      const data = new Date('2026-01-01T00:00:00Z');
      const buffer = Buffer.from('x');
      const saida = cifra.cifrarSaida({ id: 12, criadoEm: data, anexo: buffer, autorId: null, outroId: undefined });
      expect(saida.criadoEm).toBe(data);
      expect(saida.anexo).toBe(buffer);
      expect(saida).toMatchObject({ id: c12, autorId: null, outroId: undefined });
    });

    it('devolve o valor primitivo como veio', () => {
      expect(cifra.cifrarSaida(5 as unknown)).toBe(5);
      expect(cifra.cifrarSaida(null)).toBeNull();
      expect(cifra.cifrarSaida('texto' as unknown)).toBe('texto');
    });

    it('usa o toJSON do objeto', () => {
      class Entidade {
        toJSON() {
          return { id: 12, nome: 'e' };
        }
      }
      expect(cifra.cifrarSaida(new Entidade())).toEqual({ id: c12, nome: 'e' });
    });

    it('não entra em laço com referência circular', () => {
      const no: Record<string, unknown> = { id: 12 };
      no.proprio = no;
      const saida = cifra.cifrarSaida(no) as Record<string, unknown>;
      expect(saida.id).toBe(c12);
      expect(saida.proprio).toBe(no);
    });

    it('ignora o campo pedido e continua cifrando os outros', () => {
      const saida = cifra.cifrarSaida({ pagamentoId: 999, id: 12, lista: [{ pagamentoId: 5 }] }, new Set(['pagamentoId']));
      expect(saida).toEqual({ pagamentoId: 999, id: c12, lista: [{ pagamentoId: 5 }] });
    });

    it('não muta a entrada', () => {
      const entrada = { id: 12, dono: { id: 7 }, ids: [1, 2] };
      const copia = JSON.parse(JSON.stringify(entrada));
      cifra.cifrarSaida(entrada);
      expect(entrada).toEqual(copia);
    });
  });

  describe('decifrarEntrada', () => {
    const c12 = cifra.cifrar(12);
    const c7 = cifra.cifrar(7);

    it('deixa null, undefined e texto vazio', () => {
      const alvo = { id: null, paiId: undefined, tioId: '' };
      cifra.decifrarEntrada(alvo);
      expect(alvo).toEqual({ id: null, paiId: undefined, tioId: '' });
    });

    it('troca o texto público pelo número, no lugar', () => {
      const alvo = { id: c12, nome: 'x' };
      cifra.decifrarEntrada(alvo);
      expect(alvo).toEqual({ id: 12, nome: 'x' });
    });

    it.each([[12], [0]])('rejeita o número cru %p com 400 ID_INVALIDO', (valor) => {
      const { status, corpo } = codigoDoErro(() => cifra.decifrarEntrada({ id: valor }));
      expect(status).toBe(400);
      expect(corpo).toEqual({ mensagem: 'Identificador inválido (id).', code: 'ID_INVALIDO' });
    });

    it('rejeita o texto só de dígitos com 400', () => {
      expect(codigoDoErro(() => cifra.decifrarEntrada({ autorId: '12' })).status).toBe(400);
    });

    it('rejeita o texto de 22 caracteres que não decifra (adulterado ou de outra chave)', () => {
      expect(codigoDoErro(() => cifra.decifrarEntrada({ id: 'A'.repeat(22) })).corpo.code).toBe('ID_INVALIDO');
      expect(codigoDoErro(() => cifra.decifrarEntrada({ id: new CifraIds(OUTRA_CHAVE).cifrar(12) })).status).toBe(400);
    });

    it('deixa o UUID e outros textos para a validação do DTO decidir', () => {
      const alvo = { id: '123e4567-e89b-12d3-a456-426614174000', codigoId: 'abc' };
      cifra.decifrarEntrada(alvo);
      expect(alvo).toEqual({ id: '123e4567-e89b-12d3-a456-426614174000', codigoId: 'abc' });
    });

    it('decifra listas, item a item', () => {
      const alvo = { itemIds: [c12, c7] };
      cifra.decifrarEntrada(alvo);
      expect(alvo.itemIds).toEqual([12, 7]);
      expect(codigoDoErro(() => cifra.decifrarEntrada({ itemIds: [c12, 7] })).status).toBe(400);
    });

    it('decifra objetos e listas aninhados, e a lista na raiz', () => {
      const alvo = { itens: [{ id: c12, extra: { autorId: c7 } }] };
      cifra.decifrarEntrada(alvo);
      expect(alvo.itens[0]).toEqual({ id: 12, extra: { autorId: 7 } });
      const raiz = [{ id: c12 }];
      cifra.decifrarEntrada(raiz);
      expect(raiz).toEqual([{ id: 12 }]);
    });

    it('decifra objeto dentro de campo de id', () => {
      const alvo = { filtroId: { id: c12 } };
      cifra.decifrarEntrada(alvo);
      expect(alvo).toEqual({ filtroId: { id: 12 } });
    });

    it('na query, ids=a,b volta como 1,2 (aceita espaço e vírgula sobrando)', () => {
      const alvo = { ids: `${cifra.cifrar(1)},${cifra.cifrar(2)}`, outrosIds: `${c12}, ${c7},` };
      cifra.decifrarEntrada(alvo);
      expect(alvo).toEqual({ ids: '1,2', outrosIds: '12,7,' });
    });

    it('na lista separada por vírgula, um item cru dá 400', () => {
      expect(codigoDoErro(() => cifra.decifrarEntrada({ ids: `${c12},5` })).status).toBe(400);
    });

    it('deixa o campo ignorado como veio, mesmo número cru', () => {
      const alvo = { pagamentoId: 999, id: c12 };
      cifra.decifrarEntrada(alvo, new Set(['pagamentoId']));
      expect(alvo).toEqual({ pagamentoId: 999, id: 12 });
    });

    it('ignora o que não é objeto, Buffer e referência circular', () => {
      expect(() => cifra.decifrarEntrada(undefined)).not.toThrow();
      expect(() => cifra.decifrarEntrada('texto')).not.toThrow();
      expect(() => cifra.decifrarEntrada(Buffer.from('x'))).not.toThrow();
      const no: Record<string, unknown> = { id: c12 };
      no.proprio = no;
      cifra.decifrarEntrada(no);
      expect(no.id).toBe(12);
    });

    it('não mexe em número ou texto de campo que não é de id', () => {
      const alvo = { idade: 30, numeroOs: '123', pago: true };
      cifra.decifrarEntrada(alvo);
      expect(alvo).toEqual({ idade: 30, numeroOs: '123', pago: true });
    });
  });
});
