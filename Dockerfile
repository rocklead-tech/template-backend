# Stage 1: Build
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# Fronteiras do monólito modular (.claude/rules/monolito-modular.md): um módulo importando o interior de outro, ou o
# shared importando um módulo, barra a imagem.
RUN npm run lint:fronteiras
# Testes unitários + cobertura ANTES do build: teste falhando ou cobertura abaixo de 90% (jest.config.ts) barra a
# imagem. O relatório (coverage/) vai na imagem e aparece na área interna, em /cobertura/.
RUN npm run test:cov
RUN npm run build

# Stage 2: Runtime
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
# Servidor em UTC (instantes em UTC; "hoje" e períodos usam o FUSO_PADRAO, nunca o do servidor). O main.ts também
# força TZ=UTC.
ENV TZ=UTC
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
# Relatório de cobertura dos testes, servido em /cobertura/ (menu interno, atrás do login interno).
COPY --from=builder /app/coverage ./coverage
COPY --from=builder /app/package.json ./
# O .env.example vira .env (defaults de todas as variáveis). Precedência: painel do servidor > .env > defaults do
# código: o Nest (ConfigModule) e o dotenv NÃO sobrescrevem o que já está no process.env.
COPY --from=builder /app/.env.example ./.env
RUN mkdir -p logs
# O servidor de deploy injeta PORT; 3020 é o padrão local.
EXPOSE 3020
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-3020}/health" >/dev/null || exit 1
CMD ["node", "dist/main.js"]
