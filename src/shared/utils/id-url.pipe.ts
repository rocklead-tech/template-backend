import { Injectable, PipeTransform } from '@nestjs/common';
import { NaoEncontradoException } from '../exception/nao-encontrado.exception';

/** Id numérico da URL; fora do formato é 404 (não revela nada). */
@Injectable()
export class IdUrlPipe implements PipeTransform<unknown, number> {
  transform(valor: unknown): number {
    const numero = typeof valor === 'number' ? valor : /^\d+$/.test(String(valor)) ? Number(valor) : NaN;
    if (!Number.isSafeInteger(numero) || numero < 1) throw new NaoEncontradoException('Registro', String(valor));
    return numero;
  }
}
