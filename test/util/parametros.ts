/**
 * O catálogo de parâmetros completo, como na subida do app: o shared registra os grupos dele ao ser importado
 * (`@shared/utils/parametros-sistema`); um módulo que registrar chaves (`<modulo>.parametros.ts`) entra aqui.
 * Carregado antes de cada arquivo de teste (`setupFiles` no jest.config.ts).
 */
import '@shared/utils/parametros-sistema';
import '@modules/produto/produto.parametros';
