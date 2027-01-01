import { Module } from '@nestjs/common';
import './produto.parametros';
import { ProdutoAdapter } from './business/adapter/produto.adapter';
import { ProdutoService } from './business/service/produto.service';
import { ProdutoController } from './controller/produto.controller';

/**
 * MÓDULO DE EXEMPLO. Projeto novo cria o próprio módulo e APAGA este (README.md, "Apagar o exemplo Produto").
 *
 * Produto: repassa (bypass) ao servico-template, sem regra, sem tabela e sem cópia. Não exporta nada.
 */
@Module({
  controllers: [ProdutoController],
  providers: [ProdutoAdapter, ProdutoService],
  exports: [],
})
export class ProdutoModule {}
