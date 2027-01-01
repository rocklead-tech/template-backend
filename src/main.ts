import './shared/database/fuso-utc';
import { setDefaultResultOrder } from 'dns';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { bancoAtivo } from '@shared/database/banco-ativo';
import { GlobalExceptionFilter } from '@shared/exception/global.exception-filter';
import { CIFRA_IDS } from '@shared/ids-publicos/cifra-ids';
import { winstonConfig } from '@shared/logger/winston.config';
import { VariaveisAmbienteService } from '@shared/business/service/variaveis-ambiente.service';
import { registrarAreaInterna } from './interno/area-interna';
import { avisarSegredosDeExemplo, registrarCabecalhosSeguranca } from './interno/seguranca-http';

setDefaultResultOrder('ipv4first');

const DESCRICAO = 'BFF do Template';

async function iniciar() {
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter({ logger: false }), {
    logger: winstonConfig,
  });

  const fastify = app.getHttpAdapter().getInstance();

  // Área interna (login interno + menu em "/" + envs, logs, infra). Registrar ANTES do Swagger: o hook de proteção
  // precisa existir antes das rotas dele.
  registrarCabecalhosSeguranca(fastify);
  avisarSegredosDeExemplo();
  const variaveis = app.get(VariaveisAmbienteService, { strict: false });
  registrarAreaInterna(app, {
    nome: 'backend-template',
    descricao: DESCRICAO,
    apiRaiz: 'api',
    swagger: 'api/docs',
    banco: bancoAtivo(),
    // Telemetria de infra: serviços e frontends conferidos em GET /interno/infra/health (endereço lido na hora).
    dependencias: [
      { tipo: 'servico', nome: 'servico-autenticacao', descricao: 'Login e usuários (SSO)', parametro: 'SERVICO_AUTENTICACAO_URL', url: () => variaveis.get('SERVICO_AUTENTICACAO_URL') },
      { tipo: 'servico', nome: 'servico-template', descricao: 'Exemplo: cadastro de produtos', parametro: 'SERVICO_TEMPLATE_URL', url: () => variaveis.get('SERVICO_TEMPLATE_URL') },
      { tipo: 'frontend', nome: 'frontend-template', descricao: 'Telas do aplicativo', parametro: 'FRONTEND_URL', url: () => variaveis.get('FRONTEND_URL') },
    ],
    rotasProtegidas: ['/paginas'],
    menu: [{ titulo: 'Template', itens: [{ titulo: 'Parâmetros do sistema', url: 'paginas/parametros' }] }],
  });

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: false, transform: true }));
  app.useGlobalFilters(new GlobalExceptionFilter(app.get(CIFRA_IDS)));
  // /health fica fora do prefixo para healthchecks de infraestrutura (Railway/Docker); o painel interno também.
  app.setGlobalPrefix('api', { exclude: ['health', 'paginas/parametros'] });

  app.enableCors({
    origin: process.env.CORS_ORIGINS?.split(',') || '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    credentials: true,
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Backend Template')
    .setDescription(DESCRICAO)
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swaggerConfig));

  const port = process.env.PORT || 3020;
  const host = process.env.BIND_HOST || '0.0.0.0';
  await app.listen(port as number, host);

  console.log(`Serviço rodando em http://${host}:${port} [log: ${process.env.LOG_LEVEL || 'info'}, banco: ${bancoAtivo() ? 'ligado' : 'desligado'}]`);
  console.log(`Swagger disponível em http://${host}:${port}/api/docs`);
}

void iniciar();
