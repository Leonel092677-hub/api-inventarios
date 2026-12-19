import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { ES_PUBLICO } from '../decoradores/publico.decorator.js';
import { UsuarioToken } from '../decoradores/usuario-actual.decorator.js';

// Se registra como APP_GUARD, asi que corre en TODAS las rutas. Lo que
// no lleve @Publico() necesita un token valido.
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const esPublico = this.reflector.getAllAndOverride<boolean>(ES_PUBLICO, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (esPublico) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const [esquema, token] = request.headers.authorization?.split(' ') ?? [];

    if (esquema !== 'Bearer' || !token) {
      throw new UnauthorizedException('Falta el token');
    }

    try {
      const payload = await this.jwt.verifyAsync<UsuarioToken>(token);
      // Lo que viaja en el request es lo que firmo la API, no lo que
      // mando el cliente: si alguien edita el token, verifyAsync falla.
      (request as Request & { usuario: UsuarioToken }).usuario = payload;
      return true;
    } catch {
      throw new UnauthorizedException('Token invalido o vencido');
    }
  }
}
