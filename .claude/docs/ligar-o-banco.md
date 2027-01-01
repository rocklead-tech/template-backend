# Ligar o banco

Com `BANCO_ATIVO=true` o `AppModule` carrega o `BancoModule` (`shared/database/banco.module.ts`): conexão, schema fixo,
entidades dos `forFeature`, `TransacaoRepository`, `/health` conferindo o banco e Migrations na área interna.

## 1. Ambiente
```bash
docker compose --profile banco up -d postgres     # porta 5451
```
No `.env`: `BANCO_ATIVO=true` e `DB_HOST=localhost DB_PORT=5451 DB_USER=postgres DB_PASS=postgres
DB_NAME=backend_template DB_SCHEMA=rocklead_template`. No `docker-compose.yml`, o `app` usa `BANCO_ATIVO: 'true'`,
`DB_HOST: postgres`, `DB_PORT: 5432` e `depends_on` do `postgres`.

Um módulo com entidade passa a **exigir** o banco: ao criar o primeiro, deixe `BANCO_ATIVO=true` no `.env.example` e
ajuste o "o módulo sobe" (`test/modulo`), trocando `conectarNoSchema` por um que só monte os metadados (`jest.mock` de
`@shared/database/schema-banco`), sem conectar.

## 2. Exemplo: entidade, migration, repository

`src/modules/pedido/model/pedido.ts`
```ts
import { Column, Entity } from 'typeorm';
import { ModeloBase } from '@shared/model/modelo-base';

@Entity('tb_pedidos')
export class Pedido extends ModeloBase {
  @Column({ type: 'varchar', length: 120 })
  descricao: string;
}
```

`src/shared/database/migrations/1800000000000-pedido-schema.ts`
```ts
import { MigrationInterface, QueryRunner } from 'typeorm';

export class PedidoSchema1800000000000 implements MigrationInterface {
  name = 'PedidoSchema1800000000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE tb_pedidos (
      id serial PRIMARY KEY,
      criado_em timestamptz NOT NULL DEFAULT now(),
      atualizado_em timestamptz NOT NULL DEFAULT now(),
      excluido_em timestamptz,
      descricao varchar(120) NOT NULL
    )`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE tb_pedidos');
  }
}
```

`src/modules/pedido/business/repository/pedido.repository.ts`
```ts
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Pedido } from '../../model/pedido';

@Injectable()
export class PedidoRepository {
  constructor(@InjectRepository(Pedido) private readonly repo: Repository<Pedido>) {}

  buscarPorId(id: number): Promise<Pedido | null> {
    return this.repo.findOneBy({ id });
  }
}
```

No módulo:
```ts
@Module({
  imports: [TypeOrmModule.forFeature([Pedido])],
  providers: [PedidoRepository, PedidoService],
  controllers: [PedidoController],
  exports: [],
})
export class PedidoModule {}
```

## 3. Rodar
`npm run migration:run` (local) ou área interna → Migrations → Executar pendentes, e reinicie. O app não roda migration
ao subir. Rotina automática que usa o banco começa com `podeUsarBanco('<modulo>.<rotina>')` (`database/estado-banco.ts`).

## 4. Parâmetros em tabela
Para alterar parâmetro sem reiniciar, copie do `servico-template` a entidade, o repository e a migration de parâmetros,
o `VariaveisAmbienteService` com leitura do banco (precedência banco → ambiente → padrão, `podeLerTabela`) e o painel
com gravação. Registre a entidade no `BancoModule`/`SharedModule` só quando o banco estiver ligado.
