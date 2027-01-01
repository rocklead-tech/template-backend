import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IdUrlPipe } from '@shared/utils/id-url.pipe';
import type { Retorno } from '@shared/utils/retorno';
import { ProdutoService } from '../business/service/produto.service';
import { AlterarSituacaoProdutoRequest } from './request/alterar-situacao-produto.request';
import { ListarProdutosRequest } from './request/listar-produtos.request';
import { ProdutoRequest } from './request/produto.request';
import { ProdutoResponse } from './response/produto.response';

@ApiTags('produtos')
@ApiBearerAuth()
@Controller('produtos')
export class ProdutoController {
  constructor(private readonly produtos: ProdutoService) {}

  @Get()
  @ApiOperation({ summary: 'Lista paginada, com busca por nome ou código e filtro de situação' })
  listar(@Query() filtro: ListarProdutosRequest): Promise<Retorno<ProdutoResponse>> {
    return this.produtos.listar(filtro);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Um produto' })
  buscar(@Param('id', IdUrlPipe) id: number): Promise<Retorno<ProdutoResponse>> {
    return this.produtos.buscar(id);
  }

  @Post()
  @ApiOperation({ summary: 'Cadastra um produto' })
  criar(@Body() dados: ProdutoRequest): Promise<Retorno<ProdutoResponse>> {
    return this.produtos.criar(dados);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Altera um produto' })
  atualizar(@Param('id', IdUrlPipe) id: number, @Body() dados: ProdutoRequest): Promise<Retorno<ProdutoResponse>> {
    return this.produtos.atualizar(id, dados);
  }

  @Patch(':id/situacao')
  @ApiOperation({ summary: 'Ativa ou inativa um produto' })
  alterarSituacao(@Param('id', IdUrlPipe) id: number, @Body() dados: AlterarSituacaoProdutoRequest): Promise<Retorno<ProdutoResponse>> {
    return this.produtos.alterarSituacao(id, dados);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Exclui um produto' })
  excluir(@Param('id', IdUrlPipe) id: number): Promise<Retorno<ProdutoResponse>> {
    return this.produtos.excluir(id);
  }
}
