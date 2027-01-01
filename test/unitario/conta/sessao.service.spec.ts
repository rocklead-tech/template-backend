import { SessaoService } from '@modules/conta/business/service/sessao.service';
import { SessaoServerService } from '@shared/business/service/sessao-server.service';
import { mockDe, Mockado } from '../../util/mock';
import { payloadDe, sessaoDe } from '../../util/fabrica';

/** SessaoService: monta a sessão a partir do token e a guarda no store em memória (sem tabela). */
describe('SessaoService', () => {
  let store: Mockado<SessaoServerService>;
  let sessoes: SessaoService;

  beforeEach(() => {
    store = mockDe<SessaoServerService>();
    sessoes = new SessaoService(store as never);
  });

  describe('iniciar', () => {
    it('monta a sessão com os dados do token, guarda no store e a devolve', () => {
      const sessao = sessoes.iniciar(payloadDe({ perfis: ['ADMIN'] }));

      expect(sessao).toMatchObject({ sub: 'sub-1', nome: 'Ana', admin: true });
      expect(store.salvar).toHaveBeenCalledWith(sessao);
    });
  });

  describe('logar (POST /autenticacao/logar)', () => {
    it('refaz a sessão com o token (os dados do usuário podem ter mudado) e devolve o usuário para o front', () => {
      const usuario = sessoes.logar(payloadDe({ nome: 'Ana Maria' }));

      expect(store.salvar).toHaveBeenCalledWith(expect.objectContaining({ sub: 'sub-1', nome: 'Ana Maria' }));
      expect(usuario).toEqual({
        usuario: { id: 'sub-1', nome: 'Ana Maria', sobrenome: 'Souza', email: 'ana@x.com', foto: null },
        perfis: ['CLIENTE'],
        admin: false,
        provedor: 'GOOGLE',
      });
    });
  });

  describe('responder (GET /autenticacao/logado)', () => {
    it('devolve a sessão atual para o front, sem gravar nada', () => {
      const usuario = sessoes.responder(sessaoDe({ admin: true, perfis: ['ADMIN'] }));

      expect(usuario).toMatchObject({ usuario: { id: 'sub-1' }, admin: true, perfis: ['ADMIN'] });
      expect(store.salvar).not.toHaveBeenCalled();
    });
  });

  describe('sair (POST /autenticacao/sair)', () => {
    it('invalida a sessão do usuário no store', () => {
      sessoes.sair('sub-1');

      expect(store.invalidar).toHaveBeenCalledWith('sub-1');
    });
  });
});
