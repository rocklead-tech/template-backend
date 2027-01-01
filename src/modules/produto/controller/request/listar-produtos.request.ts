import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { Aparado, SITUACOES_PRODUTO, type SituacaoProduto } from './comum';

export class ListarProdutosRequest {
  @ApiPropertyOptional({ description: 'Nome ou código' })
  @Aparado()
  @IsOptional()
  @IsString()
  @MaxLength(120, { message: 'A busca tem no máximo 120 caracteres.' })
  busca?: string;

  @ApiPropertyOptional({ enum: SITUACOES_PRODUTO })
  @IsOptional()
  @IsIn(SITUACOES_PRODUTO, { message: 'A situação é ATIVO ou INATIVO.' })
  situacao?: SituacaoProduto;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'A página é um número inteiro.' })
  @Min(1, { message: 'A página começa em 1.' })
  pagina?: number;

  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'O limite é um número inteiro.' })
  @Min(1, { message: 'O limite vai de 1 a 100.' })
  @Max(100, { message: 'O limite vai de 1 a 100.' })
  limite?: number;
}
