import { Injectable, Logger } from '@nestjs/common';
import { VariaveisAmbienteService } from '../service/variaveis-ambiente.service';
import { NaoAutorizadoException } from '../../exception/nao-autorizado.exception';
import { ServicoIndisponivelException } from '../../exception/servico-indisponivel.exception';
import { JwtPayload } from '../../utils/jwt-payload';

/** Cliente do servico-autenticacao: o backend não emite token, só confere no serviço. */
@Injectable()
export class AutenticacaoAdapter {
  private readonly logger = new Logger('shared/AutenticacaoAdapter');

  constructor(private readonly variaveis: VariaveisAmbienteService) {}

  private get baseUrl(): string {
    return this.variaveis.get('SERVICO_AUTENTICACAO_URL') ?? '';
  }

  /** O UUID deste aplicativo no auth: com ele, o `validar` recusa token emitido para outro aplicativo. */
  private get appId(): string {
    return this.variaveis.get('SERVICO_AUTENTICACAO_APP_ID') ?? '';
  }

  /** Devolve o payload do token. Token inválido (4xx do auth, menos 429): 401. Serviço fora do ar, 429 ou 5xx: 503. */
  async validarToken(token: string): Promise<JwtPayload> {
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/api/validar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Com o `aplicativo`, um token de outro aplicativo é recusado (4xx: 401 aqui).
        body: JSON.stringify(this.appId ? { token, aplicativo: this.appId } : { token }),
        signal: AbortSignal.timeout(5000),
      });
    } catch (erro) {
      this.logger.error(`Falha ao validar o token no servico-autenticacao: ${(erro as Error).message}`);
      throw new ServicoIndisponivelException('O serviço de autenticação não respondeu.');
    }
    // O auth recusa o token revogado ou inválido com 4xx (422 na `AutenticacaoException`). 429 é limite: serviço, não token.
    if (res.status >= 400 && res.status < 500 && res.status !== 429) {
      throw new NaoAutorizadoException('Token inválido ou expirado.');
    }
    if (!res.ok) {
      this.logger.error(`O servico-autenticacao respondeu ${res.status} ao validar o token`);
      throw new ServicoIndisponivelException('O serviço de autenticação não respondeu.');
    }
    return (await res.json()) as JwtPayload;
  }
}
