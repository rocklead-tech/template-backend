# Monólito modular (REGRA OBRIGATÓRIA)

## Módulos
| Módulo | Assunto | Depende de | Exporta |
|---|---|---|---|
| `conta` | sessão a partir do token, interceptors de autenticação e de ids | só o shared | nada |
| `produto` | **EXEMPLO**: repasse ao `servico-template` | só o shared | nada |

> **`produto` é exemplo.** Todo projeto novo cria o próprio módulo e APAGA o `produto` (README, "Apagar o exemplo
> Produto"). `shared`, `interno` e `conta` não podem citar nem depender dele, e nenhum módulo real deve usá-lo.

## Regras
1. Um módulo importa só o próprio código, `@shared/*`, `@modules/<outro>/public/*` (se estiver nas dependências) e
   `src/interno`. O `<modulo>.module.ts` pode importar o `.module.ts` do outro.
2. O `shared` nunca importa de `modules`: inverta com registro (`registrarParametros`) ou evento
   (`EventosDominioService`).
3. `@Module` exporta só a Facade (`public/<modulo>.facade.ts`), ou nada. Facade recebe e devolve DTO.
4. Sem ciclo entre módulos. Sem FK entre módulos (quando houver banco).
5. Módulo novo: `app.module.ts`, `DEPENDENCIAS` do `eslint.config.mjs`, `MODULOS` do `jest.config.ts`, esta tabela e testes.
6. Testes obrigatórios, com 90% por módulo; a trava nunca baixa nem se tira arquivo da cobertura.

Conferir: `npm run lint:fronteiras` (o Dockerfile roda antes dos testes).
