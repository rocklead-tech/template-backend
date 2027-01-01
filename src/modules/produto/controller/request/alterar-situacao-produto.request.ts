import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { SITUACOES_PRODUTO, type SituacaoProduto } from './comum';

export class AlterarSituacaoProdutoRequest {
  @ApiProperty({ enum: SITUACOES_PRODUTO })
  @IsIn(SITUACOES_PRODUTO, { message: 'A situação é ATIVO ou INATIVO.' })
  situacao: SituacaoProduto;
}
