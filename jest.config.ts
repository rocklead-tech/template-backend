import type { Config } from 'jest';

/**
 * Testes do backend (pasta test/, fora de src/), monólito modular (`.claude/rules/monolito-modular.md`).
 *
 * - Um "project" do Jest por módulo: `npm test` roda tudo; `npm run test:<modulo>` roda um só (`--selectProjects`).
 *   `npm run test:modulo` roda o "o módulo sobe".
 * - test/unitario/<modulo>/*.spec.ts: regras dos services, converters e adapters, com o que é de fora mockado
 *   (test/util/mock.ts).
 * - test/modulo/: "o módulo sobe" (o AppModule resolve a injeção de dependências, sem banco) e o que cada módulo exporta.
 * - Cobertura: services, converters, adapters, utils e parâmetros do shared e de cada módulo, e a public/. Ficam fora:
 *   repositories (banco), controllers, DTOs, models, módulos, main e a área interna.
 * - **Trava de 90%** nas quatro medidas, global e **por módulo**. Abaixo disso `npm run test:cov` falha, e o build do
 *   Docker também. A trava não baixa e nenhum arquivo sai da cobertura para passar: escreve-se o teste.
 */
const MAPA_ALIASES = {
  '^@modules/(.*)$': '<rootDir>/src/modules/$1',
  '^@shared/(.*)$': '<rootDir>/src/shared/$1',
};

const base = {
  rootDir: '.',
  moduleFileExtensions: ['ts', 'js', 'json'],
  moduleNameMapper: MAPA_ALIASES,
  // O tsconfig tem isolatedModules: o ts-jest só transpila (rápido). Os tipos dos testes são conferidos pelo `tsc --noEmit`.
  // Metadados de decorator só nas entidades (model/ do shared e de cada módulo, test/transformador-entidades.js): o
  // TypeORM precisa deles. No resto ficam desligados (test/tsconfig.json), senão cada construtor de service ganharia
  // branches gerados pelo TypeScript que nenhum teste cobre. Barra dos dois tipos: no Windows o caminho chega com "\".
  transform: {
    '[/\\\\]src[/\\\\](shared|modules[/\\\\][^/\\\\]+)[/\\\\]model[/\\\\].+\\.ts$': '<rootDir>/test/transformador-entidades.js',
    '^.+\\.ts$': ['ts-jest', { tsconfig: '<rootDir>/test/tsconfig.json' }] as [string, Record<string, unknown>],
  },
  // O catálogo de parâmetros completo (shared + módulos que registrarem chaves).
  setupFiles: ['<rootDir>/test/util/parametros.ts'],
  testEnvironment: 'node',
  clearMocks: true,
  restoreMocks: true,
};

const projeto = (nome: string) => ({ ...base, displayName: nome, testMatch: [`<rootDir>/test/unitario/${nome}/**/*.spec.ts`] });

/** Os módulos (src/modules/<m>). Módulo novo entra aqui: ganha o project de teste e a trava de 90%. */
export const MODULOS = [
  'conta',
  'produto', // módulo de exemplo
];

const TRAVA = { statements: 90, branches: 90, functions: 90, lines: 90 };

const config: Config = {
  rootDir: '.',
  projects: [
    projeto('shared'),
    ...MODULOS.map(projeto),
    // "O módulo sobe": o Nest precisa dos metadados de decorator em todo o código (injeção pelo construtor).
    {
      ...base,
      displayName: 'modulo',
      testMatch: ['<rootDir>/test/modulo/**/*.spec.ts'],
      // O @fastify/middie (do FastifyAdapter) traz um path-to-regexp aninhado só ESM, que o Jest não carrega: nos testes
      // usa-se o do topo do node_modules (build CommonJS, mesma API que o middie usa: parse e pathToRegexp).
      moduleNameMapper: { ...MAPA_ALIASES, '^path-to-regexp$': '<rootDir>/node_modules/path-to-regexp/dist/index.js' },
      transform: { '^.+\\.ts$': '<rootDir>/test/transformador-entidades.js' },
      // Fora da cobertura: com os metadados de decorator o mesmo arquivo ganha outros branches, e o relatório juntaria
      // os dois. A cobertura vem só dos unitários.
      coveragePathIgnorePatterns: ['<rootDir>/src/'],
    },
  ],
  collectCoverageFrom: [
    'src/shared/business/service/**/*.ts',
    'src/shared/business/converter/**/*.ts',
    'src/shared/business/adapter/**/*.ts',
    'src/shared/utils/**/*.ts',
    'src/shared/ids-publicos/**/*.ts',
    'src/modules/*/business/**/*.ts',
    '!src/modules/*/business/repository/**',
    'src/modules/*/public/**/*.ts',
    'src/modules/*/utils/**/*.ts',
    'src/modules/*/*.parametros.ts',
    // Sem regra para testar isolado: decorators de parâmetro do Nest.
    '!src/shared/utils/sessao-atual.decorator.ts',
    '!src/shared/utils/usuario-request.ts',
  ],
  coverageDirectory: '<rootDir>/coverage',
  // html: relatório em /cobertura/; json-summary: totais na tela inicial da área interna; text-summary: resumo no terminal.
  coverageReporters: ['text-summary', 'html', 'json-summary'],
  coverageThreshold: {
    global: TRAVA,
    ...Object.fromEntries(MODULOS.map((m) => [`./src/modules/${m}/`, TRAVA])),
  },
};

export default config;
