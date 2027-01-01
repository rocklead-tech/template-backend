import { SetMetadata } from '@nestjs/common';

export const IS_ADMIN_KEY = 'isAdmin';

/**
 * Marca um endpoint (ou controller inteiro) como restrito ao perfil ADMIN.
 * O AuthInterceptor valida a anotação após confirmar o token.
 */
export const Admin = () => SetMetadata(IS_ADMIN_KEY, true);
