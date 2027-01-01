import './fuso-utc';
import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { join } from 'path';
import { opcoesDeSchema } from './schema-banco';

config();

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 5432,
  username: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  entities: [join(__dirname, '../model/*.{ts,js}'), join(__dirname, '../../modules/*/model/*.{ts,js}')],
  migrations: [join(__dirname, './migrations/*.{ts,js}')],
  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
  // Schema fixo (DB_SCHEMA) + IPv4 (evita problema de IPv6 em provedores de banco gerenciado). O schema precisa existir:
  // a aplicação o cria ao subir (database/schema-banco.ts).
  ...opcoesDeSchema(process.env.DB_SCHEMA, { family: 4 }),
});
