import { Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SessaoServer } from '@shared/model/sessao-server';
import { criarRetorno, criarRetornoVazio, type Retorno } from '@shared/utils/retorno';
import { JwtPayload } from '@shared/utils/jwt-payload';
import { SessaoAtual } from '@shared/utils/sessao-atual.decorator';
import { UsuarioAtual } from '@shared/utils/usuario-request';
import { SessaoService } from '../business/service/sessao.service';
import { SessaoUsuarioResponse } from './response/sessao-usuario.response';

@ApiTags('autenticacao')
@ApiBearerAuth()
@Controller('autenticacao')
export class AutenticacaoController {
  constructor(private readonly sessoes: SessaoService) {}

  @Post('logar')
  @ApiOperation({ summary: 'Monta a sessão depois do login no servico-autenticacao e devolve o usuário' })
  logar(@UsuarioAtual() payload: JwtPayload): Retorno<SessaoUsuarioResponse> {
    return criarRetorno(this.sessoes.logar(payload));
  }

  @Get('logado')
  @ApiOperation({ summary: 'Sessão atual (sem gravar nada)' })
  logado(@SessaoAtual() sessao: SessaoServer): Retorno<SessaoUsuarioResponse> {
    return criarRetorno(this.sessoes.responder(sessao));
  }

  @Post('sair')
  @ApiOperation({ summary: 'Encerra a sessão no servidor' })
  sair(@SessaoAtual() sessao: SessaoServer): Retorno<never> {
    this.sessoes.sair(sessao.sub);
    return criarRetornoVazio('Sessão encerrada.');
  }
}
