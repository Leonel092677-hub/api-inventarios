import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { ROLES } from '../decoradores/roles.decorator.js';
import { UsuarioToken } from '../decoradores/usuario-actual.decorator.js';
import { RolUsuario } from '../../generated/prisma/client.js';

// Corre DESPUES del JwtAuthGuard: para entonces ya hay usuario en el
// request. 401 es "no se quien eres"; 403, "se quien eres y no puedes".
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<RolUsuario[]>(ROLES, [
      context.getHandler(),
      context.getClass(),
    ]);

    // Sin @Roles() la ruta vale para cualquier usuario autenticado.
    if (!roles?.length) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<Request & { usuario?: UsuarioToken }>();

    if (!request.usuario || !roles.includes(request.usuario.rol)) {
      throw new ForbiddenException('Tu rol no permite esta operacion');
    }

    return true;
  }
}
