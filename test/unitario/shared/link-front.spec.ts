import { linkDoFront } from '@shared/utils/link-front';
import { mockDe } from '../../util/mock';

describe('linkDoFront', () => {
  const com = (frontend: string | null) => {
    const variaveis = mockDe();
    variaveis.get.mockImplementation((c: string) => (c === 'FRONTEND_URL' ? frontend : null));
    return variaveis as never;
  };

  it('FRONTEND_URL sem barra final: base + caminho', () => {
    expect(linkDoFront(com('https://app.exemplo.com'), '/app/inicio')).toBe('https://app.exemplo.com/app/inicio');
  });

  it('FRONTEND_URL com uma ou várias barras finais: a barra não duplica', () => {
    expect(linkDoFront(com('https://app.exemplo.com/'), '/app/inicio')).toBe('https://app.exemplo.com/app/inicio');
    expect(linkDoFront(com('https://app.exemplo.com///'), '/app/inicio')).toBe('https://app.exemplo.com/app/inicio');
  });

  it('FRONTEND_URL vazia ou ausente: o link fica relativo', () => {
    expect(linkDoFront(com(''), '/app/inicio')).toBe('/app/inicio');
    expect(linkDoFront(com(null), '/app/inicio')).toBe('/app/inicio');
  });
});
