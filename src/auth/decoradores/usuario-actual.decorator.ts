import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { RolUsuario } from '../../generated/prisma/client.js';

export interface UsuarioToken {
  sub: number;
  email: string;
  rol: RolUsuario;
}

// Evita repetir request.usuario en cada controlador.
export const UsuarioActual = createParamDecorator(
  (_dato: unknown, ctx: ExecutionContext): UsuarioToken =>
    ctx.switchToHttp().getRequest<{ usuario: UsuarioToken }>().usuario,
);
