import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { IdsPublicosInterceptor } from '@shared/ids-publicos/ids-publicos.interceptor';
import { SessaoService } from './business/service/sessao.service';
import { AutenticacaoController } from './controller/autenticacao.controller';
import { AuthInterceptor } from './interceptor/auth.interceptor';

/** Sessão a partir do token do servico-autenticacao, sem tabela. Ninguém usa a conta por dentro: não exporta nada. */
@Module({
  controllers: [AutenticacaoController],
  providers: [
    SessaoService,
    { provide: APP_INTERCEPTOR, useClass: AuthInterceptor },
    // Depois do login: 401/403 vêm antes do 400 de id (a ordem dos APP_INTERCEPTOR é a do registro).
    { provide: APP_INTERCEPTOR, useClass: IdsPublicosInterceptor },
  ],
  exports: [],
})
export class ContaModule {}
