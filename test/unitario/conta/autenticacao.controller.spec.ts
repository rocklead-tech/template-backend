import { AutenticacaoController } from '@modules/conta/controller/autenticacao.controller';
import { SessaoService } from '@modules/conta/business/service/sessao.service';
import { SessaoUsuarioResponse } from '@modules/conta/controller/response/sessao-usuario.response';
import { mockDe, Mockado } from '../../util/mock';
import { payloadDe, sessaoDe } from '../../util/fabrica';

/** AutenticacaoController: recebe o usuário e a sessão que o AuthInterceptor anexou, chama o service e embrulha no Retorno. */
describe('AutenticacaoController', () => {
  let sessoes: Mockado<SessaoService>;
  let controller: AutenticacaoController;
  const usuario: SessaoUsuarioResponse = {
    usuario: { id: 'sub-1', nome: 'Ana', sobrenome: null, email: null, foto: null },
    perfis: ['CLIENTE'],
    admin: false,
    provedor: 'GOOGLE',
  };

  beforeEach(() => {
    sessoes = mockDe<SessaoService>();
    controller = new AutenticacaoController(sessoes as never);
  });

  it('logar: monta a sessão com o payload do token e devolve o usuário no envelope', () => {
    const payload = payloadDe();
    sessoes.logar.mockReturnValue(usuario);

    expect(controller.logar(payload)).toEqual({ dados: [usuario], paginacao: {}, mensagem: '' });
    expect(sessoes.logar).toHaveBeenCalledWith(payload);
  });

  it('logado: devolve a sessão atual no envelope', () => {
    const sessao = sessaoDe();
    sessoes.responder.mockReturnValue(usuario);

    expect(controller.logado(sessao)).toEqual({ dados: [usuario], paginacao: {}, mensagem: '' });
    expect(sessoes.responder).toHaveBeenCalledWith(sessao);
  });

  it('sair: encerra a sessão do usuário logado e responde "Sessão encerrada."', () => {
    expect(controller.sair(sessaoDe({ sub: 'sub-9' }))).toEqual({ dados: [], paginacao: {}, mensagem: 'Sessão encerrada.' });
    expect(sessoes.sair).toHaveBeenCalledWith('sub-9');
  });
});
