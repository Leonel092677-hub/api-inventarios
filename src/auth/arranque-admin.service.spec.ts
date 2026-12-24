import * as bcrypt from 'bcryptjs';
import { ArranqueAdminService } from './arranque-admin.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ConfigService } from '@nestjs/config';
import { RolUsuario } from '../generated/prisma/client.js';

type Entorno = Record<string, string | undefined>;

function construir(entorno: Entorno, usuarioEnBase: unknown = null) {
  const buscar = vi.fn().mockResolvedValue(usuarioEnBase);
  const crear = vi.fn().mockResolvedValue({ id: 1 });

  const prisma = {
    usuario: { findUnique: buscar, create: crear },
  } as unknown as PrismaService;

  const config = {
    get: vi.fn((clave: string) => entorno[clave]),
  } as unknown as ConfigService;

  return { service: new ArranqueAdminService(prisma, config), buscar, crear };
}

const ENTORNO_COMPLETO = {
  ADMIN_EMAIL: 'Superadmin@AITEC.edu.ec',
  ADMIN_PASSWORD: 'una-clave-larga-de-verdad',
  ADMIN_NOMBRE: 'Administrador del sistema',
};

describe('ArranqueAdminService', () => {
  it('crea el administrador cuando la base no tiene ninguno', async () => {
    const { service, crear } = construir(ENTORNO_COMPLETO);

    expect(await service.crearAdminSiHaceFalta()).toBe('creado');

    const { data } = crear.mock.calls[0][0] as {
      data: { email: string; rol: RolUsuario; passwordHash: string; nombre: string };
    };

    expect(data.email).toBe('superadmin@aitec.edu.ec');
    expect(data.rol).toBe(RolUsuario.ADMIN);
    expect(data.nombre).toBe('Administrador del sistema');
  });

  it('nunca guarda la clave en claro', async () => {
    const { service, crear } = construir(ENTORNO_COMPLETO);
    await service.crearAdminSiHaceFalta();

    const { data } = crear.mock.calls[0][0] as {
      data: { passwordHash: string };
    };

    expect(data.passwordHash).not.toBe(ENTORNO_COMPLETO.ADMIN_PASSWORD);
    expect(data.passwordHash.startsWith('$2')).toBe(true);
    expect(
      await bcrypt.compare(ENTORNO_COMPLETO.ADMIN_PASSWORD, data.passwordHash),
    ).toBe(true);
  });

  it('si la cuenta ya existe no la toca: ni la clave ni el rol', async () => {
    const { service, crear } = construir(ENTORNO_COMPLETO, {
      id: 7,
      rol: RolUsuario.ADMIN,
    });

    expect(await service.crearAdminSiHaceFalta()).toBe('ya-existe');
    expect(crear).not.toHaveBeenCalled();
  });

  it('tampoco promueve a un usuario que ya existia con otro rol', async () => {
    const { service, crear } = construir(ENTORNO_COMPLETO, {
      id: 8,
      rol: RolUsuario.BODEGUERO,
    });

    expect(await service.crearAdminSiHaceFalta()).toBe('ya-existe');
    expect(crear).not.toHaveBeenCalled();
  });

  it('sin las variables no crea nada', async () => {
    const { service, crear, buscar } = construir({});

    expect(await service.crearAdminSiHaceFalta()).toBe('sin-configurar');
    expect(buscar).not.toHaveBeenCalled();
    expect(crear).not.toHaveBeenCalled();
  });

  it('con el correo pero sin la clave tampoco', async () => {
    const { service, crear } = construir({
      ADMIN_EMAIL: 'superadmin@aitec.edu.ec',
    });

    expect(await service.crearAdminSiHaceFalta()).toBe('sin-configurar');
    expect(crear).not.toHaveBeenCalled();
  });

  it('si la base no responde, la API arranca igual', async () => {
    const { service, buscar } = construir(ENTORNO_COMPLETO);
    buscar.mockRejectedValueOnce(new Error('sin conexion'));

    // No lanza: devuelve 'fallo' y deja que /health siga contestando.
    await expect(service.crearAdminSiHaceFalta()).resolves.toBe('fallo');
  });

  it('el gancho de arranque de Nest no propaga el fallo', async () => {
    const { service, buscar } = construir(ENTORNO_COMPLETO);
    buscar.mockRejectedValueOnce(new Error('sin conexion'));

    await expect(service.onApplicationBootstrap()).resolves.toBeUndefined();
  });
});
