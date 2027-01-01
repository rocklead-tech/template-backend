import { paraSessaoServer, paraSessaoUsuarioResponse } from '@modules/conta/business/converter/sessao.converter';
import { payloadDe, sessaoDe } from '../../util/fabrica';

/** sessao.converter: do token (JwtPayload) para a sessão do servidor, e da sessão para o que o front recebe. */
describe('sessao.converter', () => {
  describe('paraSessaoServer (token → sessão)', () => {
    it('copia a identidade do usuário e o provedor do login', () => {
      expect(paraSessaoServer(payloadDe({ foto: 'https://foto/ana.png' }))).toMatchObject({
        sub: 'sub-1',
        nome: 'Ana',
        sobrenome: 'Souza',
        email: 'ana@x.com',
        foto: 'https://foto/ana.png',
        perfis: ['CLIENTE'],
        provedor: 'GOOGLE',
      });
    });

    it('a sessão vale até o token expirar (exp em segundos vira instante)', () => {
      expect(paraSessaoServer(payloadDe({ exp: 1_800_003_600 })).expiraEm).toEqual(new Date(1_800_003_600_000));
    });

    it.each([
      ['sobrenome vazio (conta sem sobrenome)', { sobrenome: '' }, 'sobrenome'],
      ['e-mail nulo (conta criada pelo celular)', { email: null }, 'email'],
      ['e-mail vazio', { email: '' }, 'email'],
      ['sem foto', { foto: undefined }, 'foto'],
    ] as const)('%s: null na sessão', (_caso, extra, campo) => {
      expect(paraSessaoServer(payloadDe(extra))[campo]).toBeNull();
    });

    describe('admin', () => {
      it('com o perfil ADMIN: admin', () => {
        expect(paraSessaoServer(payloadDe({ perfis: ['CLIENTE', 'ADMIN'] })).admin).toBe(true);
      });

      it('sem o perfil ADMIN: não é admin', () => {
        expect(paraSessaoServer(payloadDe({ perfis: ['CLIENTE', 'COLABORADOR'] })).admin).toBe(false);
      });

      it('token sem a lista de perfis: perfis vazios e não é admin', () => {
        const sessao = paraSessaoServer(payloadDe({ perfis: undefined as never }));

        expect(sessao.perfis).toEqual([]);
        expect(sessao.admin).toBe(false);
      });
    });
  });

  describe('paraSessaoUsuarioResponse (sessão → front)', () => {
    it('o usuário sai com o sub no campo id (cifrado na saída pelo interceptor de ids públicos)', () => {
      expect(paraSessaoUsuarioResponse(sessaoDe({ sobrenome: null, email: null }))).toEqual({
        usuario: { id: 'sub-1', nome: 'Ana', sobrenome: null, email: null, foto: null },
        perfis: ['CLIENTE'],
        admin: false,
        provedor: 'GOOGLE',
      });
    });

    it('não leva o que é só do servidor (expiração da sessão)', () => {
      expect(JSON.stringify(paraSessaoUsuarioResponse(sessaoDe()))).not.toContain('expiraEm');
    });
  });
});
