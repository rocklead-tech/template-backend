import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CIFRA_IDS, CifraIds } from './ids-publicos/cifra-ids';
import { VariaveisAmbienteService } from './business/service/variaveis-ambiente.service';
import { EventosDominioService } from './business/service/eventos-dominio.service';
import { SessaoServerService } from './business/service/sessao-server.service';
import { AutenticacaoAdapter } from './business/adapter/autenticacao.adapter';
import { ServicoHttp } from './business/adapter/servico-http';
import { PainelParametrosController } from './controller/paginas/painel-parametros.controller';

/** O que todo módulo usa sem importar (é @Global): sem regra de nenhum assunto. */
const EXPORTADOS = [VariaveisAmbienteService, EventosDominioService, SessaoServerService, AutenticacaoAdapter, ServicoHttp];

/**
 * Núcleo do backend (.claude/rules/monolito-modular.md): parâmetros, eventos, sessões em memória, o adapter do
 * servico-autenticacao e o cliente HTTP dos serviços. Nunca importa um módulo. O que depende de banco fica no
 * `BancoModule` (database/banco.module.ts), ligado por `BANCO_ATIVO`.
 */
@Global()
@Module({
  controllers: [PainelParametrosController],
  providers: [
    ...EXPORTADOS,
    // Exceção consciente à regra do ConfigService: chave de infraestrutura lida uma vez na subida (falha rápida).
    { provide: CIFRA_IDS, useFactory: (cfg: ConfigService) => new CifraIds(cfg.get<string>('ID_PUBLICO_CHAVE')), inject: [ConfigService] },
  ],
  exports: [...EXPORTADOS, CIFRA_IDS],
})
export class SharedModule {}
