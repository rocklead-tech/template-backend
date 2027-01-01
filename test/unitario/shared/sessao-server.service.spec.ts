import { SessaoServerService } from '@shared/business/service/sessao-server.service';
import { sessaoDe } from '../../util/fabrica';

/** SessaoServerService: as sessões ficam em memória no servidor, até o token expirar. */
describe('SessaoServerService', () => {
  const store = new SessaoServerService();
  afterEach(() => store.invalidar('sub-1'));

  it('salva e obtém pelo sub; sub desconhecido é null', () => {
    store.salvar(sessaoDe());

    expect(store.obter('sub-1')).toMatchObject({ sub: 'sub-1' });
    expect(store.obter('outro')).toBeNull();
  });

  it('sessão expirada some do store e devolve null', () => {
    store.salvar(sessaoDe({ expiraEm: new Date(Date.now() - 1000) }));

    expect(store.obter('sub-1')).toBeNull();
    expect(store.obter('sub-1')).toBeNull();
  });

  it('invalidar tira a sessão, e vale para outra instância do serviço (o store é um só)', () => {
    store.salvar(sessaoDe());

    new SessaoServerService().invalidar('sub-1');

    expect(store.obter('sub-1')).toBeNull();
  });
});
