import { Controller, Get, Req, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { AcessoInternoUtil } from '../../../interno/acesso-interno.util';
import { esc, paginaInterna } from '../../../interno/interno.layout';
import { Publico } from '../../decorator/publico.decorator';
import { SemCifraIds } from '../../ids-publicos/sem-cifra-ids.decorator';
import { VariaveisAmbienteService } from '../../business/service/variaveis-ambiente.service';
import { GrupoParametrosResponse } from '../response/parametro-sistema/grupo-parametros.response';
import { ParametroSistemaResponse } from '../response/parametro-sistema/parametro-sistema.response';

const SUBTITULO =
  'Parâmetros do catálogo, com o valor que está valendo e de onde vem. Só leitura: para mudar, altere a variável no ambiente (.env ou painel do servidor) e reinicie. Credenciais nunca aparecem: só o final.';

const CSS_PAINEL = `<style>
.pp-ajuda{color:var(--suave);font-size:12px;margin:2px 0}
.pp-linha{display:grid;grid-template-columns:minmax(220px,1fr) minmax(260px,1.2fr);gap:14px;padding:10px 0;border-top:1px solid var(--borda)}
.pp-linha strong{display:block}
.pp-valor{word-break:break-all}
</style>`;

/**
 * Painel interno (login interno): parâmetros em `/paginas/parametros`, fora do prefixo `/api`, só leitura.
 * `@Publico()` só tira o JWT: quem protege é o login interno (hook da área interna em `/paginas` e a conferência aqui).
 * O HTML é gerado em TypeScript (`paginaInterna`).
 */
@ApiExcludeController()
@Publico()
@SemCifraIds()
@Controller('paginas/parametros')
export class PainelParametrosController {
  constructor(private readonly variaveis: VariaveisAmbienteService) {}

  @Get()
  ver(@Req() req: FastifyRequest, @Res() reply: FastifyReply) {
    if (!AcessoInternoUtil.autenticado(req)) return reply.code(401).send({ dados: [], mensagem: 'Acesso interno não autenticado.' });
    const corpo = `${CSS_PAINEL}${this.variaveis
      .listar()
      .map((g) => this.grupo(g))
      .join('')}`;
    return reply
      .code(200)
      .header('cache-control', 'no-store')
      .type('text/html; charset=utf-8')
      .send(paginaInterna('Parâmetros do sistema', esc(SUBTITULO), corpo));
  }

  private grupo(g: GrupoParametrosResponse): string {
    return `<div class="cartao"><h3>${esc(g.titulo)}</h3><p class="pp-ajuda">${esc(g.descricao)}</p>${g.parametros.map((p) => this.linha(p)).join('')}</div>`;
  }

  private linha(p: ParametroSistemaResponse): string {
    const valor = p.tipo === 'segredo' ? (p.mascara ?? '') : (p.valor ?? '');
    const unidade = p.unidade ? ` ${esc(p.unidade)}` : '';
    return `<div class="pp-linha">
  <div><strong>${esc(p.rotulo)}</strong><div class="pp-ajuda">${esc(p.descricao)}</div>
    <div class="pp-ajuda"><code>${esc(p.chave)}</code></div></div>
  <div><div class="pp-valor mono">${valor ? `${esc(valor)}${unidade}` : '<span class="vazio">(não definido)</span>'}</div>
    <div class="pp-ajuda"><span class="selo${p.origem === 'vazio' ? ' aviso' : ''}">${esc(p.origem)}</span> Padrão: ${p.padrao ? esc(p.padrao) : 'sem padrão'}</div></div>
</div>`;
  }
}
