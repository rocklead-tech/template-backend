import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { AutenticacaoAdapter } from '@shared/business/adapter/autenticacao.adapter';
import { SessaoServerService } from '@shared/business/service/sessao-server.service';
import { IS_ADMIN_KEY } from '@shared/decorator/admin.decorator';
import { IS_PUBLICO_KEY } from '@shared/decorator/publico.decorator';
import { IS_SESSAO_OPCIONAL_KEY } from '@shared/decorator/sessao-opcional.decorator';
import { AcessoNegadoException } from '@shared/exception/acesso-negado.exception';
import { NaoAutorizadoException } from '@shared/exception/nao-autorizado.exception';
import { SessaoServer } from '@shared/model/sessao-server';
import { JwtPayload, PERFIL_ADMIN } from '@shared/utils/jwt-payload';
import { SessaoService } from '../business/service/sessao.service';

/** O que o interceptor lê e grava na requisição. */
interface RequisicaoAutenticada {
  headers: { authorization?: string };
  usuario?: JwtPayload;
  sessao?: SessaoServer;
}

/**
 * Global (registrado no ContaModule): valida o token no servico-autenticacao, resolve a sessão (store em memória ou
 * `SessaoService.iniciar`) e confere `@Admin()`. Rota `@Publico()` passa direto; com `@SessaoOpcional()` também, mas com
 * a sessão anexada quando há um token válido.
 */
@Injectable()
export class AuthInterceptor implements NestInterceptor {
  constructor(
    private readonly autenticacao: AutenticacaoAdapter,
    private readonly store: SessaoServerService,
    private readonly sessoes: SessaoService,
    private readonly reflector: Reflector,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const alvos = [context.getHandler(), context.getClass()];
    const request = context.switchToHttp().getRequest<RequisicaoAutenticada>();
    const token = /^Bearer\s+(\S+)$/i.exec(request.headers.authorization ?? '')?.[1];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLICO_KEY, alvos)) {
      if (token && this.reflector.getAllAndOverride<boolean>(IS_SESSAO_OPCIONAL_KEY, alvos)) await this.sessaoOpcional(request, token);
      return next.handle();
    }

    if (!token) throw new NaoAutorizadoException('Token ausente.');

    const payload = await this.autenticacao.validarToken(token);

    if (this.reflector.getAllAndOverride<boolean>(IS_ADMIN_KEY, alvos) && !payload.perfis?.includes(PERFIL_ADMIN)) {
      throw new AcessoNegadoException('Acesso exclusivo para administradores.');
    }

    request.usuario = payload;
    request.sessao = this.store.obter(payload.sub) ?? this.sessoes.iniciar(payload);
    return next.handle();
  }

  /** `@Publico()` + `@SessaoOpcional()`: anexa a sessão se o token valer; qualquer falha deixa a rota anônima. */
  private async sessaoOpcional(request: RequisicaoAutenticada, token: string): Promise<void> {
    try {
      const payload = await this.autenticacao.validarToken(token);
      const sessao = this.store.obter(payload.sub) ?? this.sessoes.iniciar(payload);
      request.usuario = payload;
      request.sessao = sessao;
    } catch {
      // Token vencido ou inválido ou auth fora do ar: a rota pública segue como anônima.
    }
  }
}
