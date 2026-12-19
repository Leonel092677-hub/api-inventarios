import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContext } from '@nestjs/common';
import { RolesGuard } from './roles.guard.js';
import { RolUsuario } from '../../generated/prisma/client.js';

function contextoCon(usuario?: { rol: RolUsuario }) {
  return {
    switchToHttp: () => ({ getRequest: () => ({ usuario }) }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  it('deja pasar cuando la ruta no exige ningun rol', () => {
    const reflector = { getAllAndOverride: () => undefined } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(guard.canActivate(contextoCon({ rol: RolUsuario.BODEGUERO }))).toBe(
      true,
    );
  });

  it('deja pasar al rol exigido', () => {
    const reflector = {
      getAllAndOverride: () => [RolUsuario.ADMIN],
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(guard.canActivate(contextoCon({ rol: RolUsuario.ADMIN }))).toBe(true);
  });

  // 403 y no 401: se sabe quien es, simplemente no le alcanza el rol.
  it('corta con 403 al rol que no alcanza', () => {
    const reflector = {
      getAllAndOverride: () => [RolUsuario.ADMIN],
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(() =>
      guard.canActivate(contextoCon({ rol: RolUsuario.BODEGUERO })),
    ).toThrow(ForbiddenException);
  });
});
