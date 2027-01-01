import { DynamicModule, Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
import { TransacaoRepository } from '../business/repository/transacao.repository';
import { conectarNoSchema, opcoesDeSchema } from './schema-banco';

/**
 * Tudo o que depende do banco, ligado só com `BANCO_ATIVO=true` (`AppModule`): conexão, schema fixo, migrations,
 * entidades (as de cada `TypeOrmModule.forFeature` dos módulos) e o `TransacaoRepository`. Com o banco desligado nada
 * daqui é carregado e nada tenta conectar.
 */
@Global()
@Module({})
export class BancoModule {
  static registrar(): DynamicModule {
    return {
      module: BancoModule,
      imports: [
        TypeOrmModule.forRootAsync({
          inject: [ConfigService],
          useFactory: (cfg: ConfigService) => ({
            type: 'postgres' as const,
            host: cfg.get<string>('DB_HOST'),
            port: cfg.get<number>('DB_PORT'),
            username: cfg.get<string>('DB_USER'),
            password: cfg.get<string>('DB_PASS'),
            database: cfg.get<string>('DB_NAME')!,
            ...opcoesDeSchema(cfg.get<string>('DB_SCHEMA')),
            autoLoadEntities: true,
            migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
            migrationsRun: false,
            synchronize: false,
            logging: cfg.get('NODE_ENV') === 'development',
            ssl: cfg.get('NODE_ENV') === 'production' ? { rejectUnauthorized: false } : false,
          }),
          // Conecta e garante o schema (cria se faltar e confere o search_path) antes de qualquer uso do banco
          dataSourceFactory: conectarNoSchema,
        }),
      ],
      providers: [TransacaoRepository],
      exports: [TransacaoRepository],
    };
  }
}
