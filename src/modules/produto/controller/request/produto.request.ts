import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNumber, IsOptional, IsString, Length, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { Aparado, SITUACOES_PRODUTO, type SituacaoProduto } from './comum';

/** Corpo de criação e de alteração. As mesmas validações do servico-template, que é quem decide. */
export class ProdutoRequest {
  @ApiProperty({ example: 'CAN-001', description: 'Letras, números, ponto, hífen e sublinhado' })
  @Aparado()
  @IsString({ message: 'Informe o código.' })
  @Length(1, 40, { message: 'O código tem de 1 a 40 caracteres.' })
  @Matches(/^[A-Za-z0-9._-]+$/, { message: 'O código aceita só letras, números, ponto, hífen e sublinhado.' })
  codigo: string;

  @ApiProperty({ example: 'Caneca' })
  @Aparado()
  @IsString({ message: 'Informe o nome.' })
  @Length(2, 120, { message: 'O nome tem de 2 a 120 caracteres.' })
  nome: string;

  @ApiPropertyOptional({ nullable: true })
  @Aparado()
  @IsOptional()
  @IsString({ message: 'A descrição deve ser um texto.' })
  @MaxLength(1000, { message: 'A descrição tem no máximo 1000 caracteres.' })
  descricao?: string | null;

  @ApiProperty({ example: 39.9 })
  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false }, { message: 'O preço é um número com até 2 casas.' })
  @Min(0, { message: 'O preço não pode ser negativo.' })
  @Max(9999999999.99, { message: 'O preço é grande demais.' })
  preco: number;

  /** Ausente: ATIVO na criação; na alteração, mantém a atual. */
  @ApiPropertyOptional({ enum: SITUACOES_PRODUTO })
  @ValidateIf((o: ProdutoRequest) => o.situacao !== undefined)
  @IsIn(SITUACOES_PRODUTO, { message: 'A situação é ATIVO ou INATIVO.' })
  situacao?: SituacaoProduto;
}
