import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { SessaoServer } from '../model/sessao-server';

export const SessaoAtual = createParamDecorator((_data: unknown, ctx: ExecutionContext): SessaoServer => {
  const request = ctx.switchToHttp().getRequest();
  return request.sessao;
});
