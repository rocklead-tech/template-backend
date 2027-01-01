import { ProdutoRequest } from '@modules/produto/controller/request/produto.request';
import { mensagensDe, validar } from '../../util/validacao';

/**
 * ProdutoRequest (corpo do POST e do PUT): as mesmas validações do servico-template, para o erro chegar ao front sem ir
 * ao serviço. Os textos passam por trim antes de validar.
 */
describe('ProdutoRequest', () => {
  const VALIDO = { codigo: 'CAN-001', nome: 'Caneca', preco: 39.9 };
  const erros = (extra: Record<string, unknown>) => mensagensDe(ProdutoRequest, { ...VALIDO, ...extra });

  it('o mínimo (código, nome e preço) passa', async () => {
    await expect(validar(ProdutoRequest, VALIDO)).resolves.toEqual(VALIDO);
  });

  it('campo fora do contrato é descartado (ex.: id ou aplicativo vindos do front)', async () => {
    const recebido = await validar(ProdutoRequest, { ...VALIDO, id: 9, aplicativoId: 3 });

    expect(recebido).not.toHaveProperty('id');
    expect(recebido).not.toHaveProperty('aplicativoId');
  });

  it('tira os espaços das pontas de código, nome e descrição', async () => {
    await expect(
      validar(ProdutoRequest, { ...VALIDO, codigo: '  CAN-001 ', nome: ' Caneca  ', descricao: '  Azul ' }),
    ).resolves.toMatchObject({
      codigo: 'CAN-001',
      nome: 'Caneca',
      descricao: 'Azul',
    });
  });

  describe('código: de 1 a 40 caracteres, só letras, números, ponto, hífen e sublinhado', () => {
    it.each(['A', 'can.001_B-2', 'X'.repeat(40)])('%p passa', async (codigo) => {
      expect(await erros({ codigo })).toEqual([]);
    });

    it('ausente: "Informe o código."', async () => {
      expect(await erros({ codigo: undefined })).toContain('Informe o código.');
    });

    it.each([[''], ['   ']])('vazio ou só espaço (%p): fora do tamanho', async (codigo) => {
      expect(await erros({ codigo })).toContain('O código tem de 1 a 40 caracteres.');
    });

    it('41 caracteres: fora do tamanho', async () => {
      expect(await erros({ codigo: 'X'.repeat(41) })).toEqual(['O código tem de 1 a 40 caracteres.']);
    });

    it.each(['CAN 001', 'CAN/001', 'cañeca'])('%p: caractere não aceito', async (codigo) => {
      expect(await erros({ codigo })).toEqual(['O código aceita só letras, números, ponto, hífen e sublinhado.']);
    });
  });

  describe('nome: de 2 a 120 caracteres', () => {
    it.each(['Ab', 'N'.repeat(120)])('%p passa', async (nome) => {
      expect(await erros({ nome })).toEqual([]);
    });

    it('ausente: "Informe o nome."', async () => {
      expect(await erros({ nome: undefined })).toContain('Informe o nome.');
    });

    it.each([['A'], ['  A  '], ['N'.repeat(121)]])('%p: fora do tamanho (conta depois do trim)', async (nome) => {
      expect(await erros({ nome })).toEqual(['O nome tem de 2 a 120 caracteres.']);
    });
  });

  describe('descrição: opcional, até 1000 caracteres', () => {
    it.each([[undefined], [null], [''], ['D'.repeat(1000)]])('%p passa', async (descricao) => {
      expect(await erros({ descricao })).toEqual([]);
    });

    it('1001 caracteres: longa demais', async () => {
      expect(await erros({ descricao: 'D'.repeat(1001) })).toEqual(['A descrição tem no máximo 1000 caracteres.']);
    });

    it('que não é texto: recusada', async () => {
      expect(await erros({ descricao: 5 })).toContain('A descrição deve ser um texto.');
    });
  });

  describe('preço: número de 0 a 9999999999.99, com até 2 casas', () => {
    it.each([0, 0.5, 39.9, 9999999999.99])('%p passa', async (preco) => {
      expect(await erros({ preco })).toEqual([]);
    });

    it.each([['39.90'], [39.999], [Number.NaN], [Number.POSITIVE_INFINITY], [undefined]])(
      '%p: não é um número com até 2 casas (texto não é convertido)',
      async (preco) => {
        expect(await erros({ preco })).toContain('O preço é um número com até 2 casas.');
      },
    );

    it('negativo: recusado', async () => {
      expect(await erros({ preco: -0.01 })).toEqual(['O preço não pode ser negativo.']);
    });

    it('acima do máximo: recusado', async () => {
      expect(await erros({ preco: 10000000000 })).toEqual(['O preço é grande demais.']);
    });
  });

  describe('situação: opcional (ausente = ATIVO na criação; mantém a atual na alteração)', () => {
    it.each([[undefined], ['ATIVO'], ['INATIVO']])('%p passa', async (situacao) => {
      expect(await erros({ situacao })).toEqual([]);
    });

    it.each([['ativo'], ['EXCLUIDO'], [null]])('%p: recusada', async (situacao) => {
      expect(await erros({ situacao })).toEqual(['A situação é ATIVO ou INATIVO.']);
    });
  });
});
