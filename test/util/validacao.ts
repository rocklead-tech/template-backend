/**
 * Validação de Request como na app: o mesmo ValidationPipe do main.ts (whitelist + transform). Devolve o objeto já
 * transformado (trim, números da query) ou as mensagens do 400.
 *
 *   await expect(validar(ProdutoRequest, corpo)).resolves.toMatchObject({ nome: 'Caneca' });
 *   expect(await mensagensDe(ProdutoRequest, { ...corpo, nome: 'x' })).toEqual(['O nome tem de 2 a 120 caracteres.']);
 */
import { BadRequestException, Type, ValidationPipe } from '@nestjs/common';

const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: false, transform: true });

export function validar<T>(classe: Type<T>, dados: unknown, tipo: 'body' | 'query' = 'body'): Promise<T> {
  return pipe.transform(dados, { type: tipo, metatype: classe }) as Promise<T>;
}

/** As mensagens do 400 (lista vazia quando passa). */
export async function mensagensDe<T>(classe: Type<T>, dados: unknown, tipo: 'body' | 'query' = 'body'): Promise<string[]> {
  try {
    await validar(classe, dados, tipo);
    return [];
  } catch (erro) {
    if (!(erro instanceof BadRequestException)) throw erro;
    return (erro.getResponse() as { message: string[] }).message;
  }
}
