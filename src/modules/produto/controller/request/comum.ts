import { Transform } from 'class-transformer';

/** Situações do produto aceitas na entrada. */
export const SITUACOES_PRODUTO = ['ATIVO', 'INATIVO'] as const;
export type SituacaoProduto = (typeof SITUACOES_PRODUTO)[number];

/** Tira os espaços das pontas antes de validar; o que não é texto segue como veio (e a validação recusa). */
export const Aparado = () => Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value));
