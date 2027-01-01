import { SetMetadata } from '@nestjs/common';

export const IS_PUBLICO_KEY = 'isPublico';

/**
 * Marca um endpoint como público — bypassa o AuthInterceptor.
 * Use em rotas de autenticação, health check e páginas de login.
 */
export const Publico = () => SetMetadata(IS_PUBLICO_KEY, true);
