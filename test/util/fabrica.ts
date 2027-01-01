/**
 * Fábricas de dados de teste: sessão e payload do token com valores válidos, que o teste sobrescreve só no que importa.
 * Nada aqui depende de banco nem de um módulo de assunto.
 */
import { SessaoServer } from '@shared/model/sessao-server';
import { JwtPayload } from '@shared/utils/jwt-payload';

export function sessaoDe(extra: Partial<SessaoServer> = {}): SessaoServer {
  return {
    sub: 'sub-1',
    nome: 'Ana',
    sobrenome: 'Souza',
    email: 'ana@x.com',
    foto: null,
    perfis: ['CLIENTE'],
    admin: false,
    provedor: 'GOOGLE',
    expiraEm: new Date('2999-01-01T00:00:00.000Z'),
    ...extra,
  };
}

export function payloadDe(extra: Partial<JwtPayload> = {}): JwtPayload {
  return Object.assign(new JwtPayload(), {
    sub: 'sub-1',
    id: 10,
    nome: 'Ana',
    sobrenome: 'Souza',
    email: 'ana@x.com',
    telefone: '5561999990000',
    perfis: ['CLIENTE'],
    permissoes: [],
    provedor: 'GOOGLE',
    iat: 1_800_000_000,
    exp: 1_800_003_600,
    ...extra,
  });
}
