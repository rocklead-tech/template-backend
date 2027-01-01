// Carrega o .env antes de ler BANCO_ATIVO na montagem dos imports (não sobrescreve o que já está no ambiente).
import 'dotenv/config';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { TerminusModule } from '@nestjs/terminus';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import * as Joi from 'joi';
import { bancoAtivo } from '@shared/database/banco-ativo';
import { BancoModule } from '@shared/database/banco.module';
import { SharedModule } from './shared/shared.module';
import { ContaModule } from './modules/conta/conta.module';
import { ProdutoModule } from './modules/produto/produto.module';
import { AppController } from './app.controller';

/** Obrigatória só com o banco ligado. */
const comBanco = (esquema: Joi.StringSchema) =>
  Joi.when('BANCO_ATIVO', { is: 'true', then: esquema.required(), otherwise: esquema.allow('').optional() });

/**
 * Monólito modular (.claude/rules/monolito-modular.md): o shared (@Global) e os módulos. Aqui ficam só a
 * infraestrutura (Joi, banco opcional, Throttler, health) e a lista dos módulos.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: Joi.object({
        PORT: Joi.number().default(3020),
        BIND_HOST: Joi.string().default('0.0.0.0'),
        NODE_ENV: Joi.string().default('development'),
        LOG_LEVEL: Joi.string().default('info'),
        CORS_ORIGINS: Joi.string().allow('').default(''),
        // Identidade do aplicativo e chaves de integração com os serviços (os ENDEREÇOS são parâmetros do catálogo)
        SERVICO_AUTENTICACAO_APP_ID: Joi.string().required(),
        SERVICO_TEMPLATE_API_KEY: Joi.string().allow('').default(''),
        // Chave dos ids públicos (64 hexadecimais; openssl rand -hex 32). Obrigatória: sem ela o backend não sobe.
        ID_PUBLICO_CHAVE: Joi.string()
          .pattern(/^[0-9a-fA-F]{64}$/)
          .required(),
        THROTTLE_TTL_MS: Joi.number().default(60000),
        THROTTLE_LIMIT: Joi.number().default(100),
        // Banco (opcional): com "false" as DB_* são ignoradas. Ver .claude/docs/ligar-o-banco.md.
        BANCO_ATIVO: Joi.string().valid('true', 'false').default('false'),
        DB_HOST: comBanco(Joi.string()),
        DB_PORT: Joi.number().default(5451),
        DB_USER: comBanco(Joi.string()),
        DB_PASS: comBanco(Joi.string()),
        DB_NAME: comBanco(Joi.string()),
        // Schema do Postgres, fixo em toda conexão (shared/database/schema-banco.ts)
        DB_SCHEMA: comBanco(Joi.string().pattern(/^[a-z_][a-z0-9_]{0,62}$/)),
      }),
    }),

    ...(bancoAtivo() ? [BancoModule.registrar()] : []),

    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => [
        { name: 'global', ttl: cfg.get<number>('THROTTLE_TTL_MS')!, limit: cfg.get<number>('THROTTLE_LIMIT')! },
      ],
    }),

    TerminusModule,

    SharedModule,
    ContaModule,
    ProdutoModule,
  ],
  controllers: [AppController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
