import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { HealthCheck, HealthCheckService, TypeOrmHealthIndicator } from '@nestjs/terminus';
import { SkipThrottle } from '@nestjs/throttler';
import { bancoAtivo } from '@shared/database/banco-ativo';
import { Publico } from '@shared/decorator/publico.decorator';
import { SemCifraIds } from '@shared/ids-publicos/sem-cifra-ids.decorator';

/**
 * Rotas de sistema públicas. Envs, logs, migrations e infra ficam na área interna (login interno):
 * src/interno/area-interna.ts.
 */
@ApiTags('sistema')
@SemCifraIds()
@Controller()
export class AppController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly db: TypeOrmHealthIndicator,
  ) {}

  /** GET /health (fora do prefixo /api): 200 = ok. Sem banco confere só o processo; com banco, também a conexão (503 se cair). */
  @Get('health')
  @Publico()
  @SkipThrottle()
  @HealthCheck()
  @ApiOperation({ summary: 'Health check do processo (e do banco, se ligado)' })
  saude() {
    return this.health.check(bancoAtivo() ? [() => this.db.pingCheck('banco_de_dados', { timeout: 3000 })] : []);
  }

  @Get()
  @Publico()
  @ApiOperation({ summary: 'Ping da API' })
  ping() {
    return { dados: [], mensagem: 'Backend Template rodando.' };
  }
}
