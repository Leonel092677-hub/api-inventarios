import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { RolUsuario } from '../generated/prisma/client.js';

function construir(usuarioEnBase: unknown) {
  const prisma = {
    usuario: {
      create: vi.fn().mockImplementation(({ data, select }) => {
        // Imita el select de Prisma: solo devuelve los campos pedidos.
        const fila = { id: 1, ...data, rol: RolUsuario.BODEGUERO };
        return Object.fromEntries(
          Object.keys(select).map((k) => [k, fila[k as keyof typeof fila]]),
        );
      }),
      findUnique: vi.fn().mockResolvedValue(usuarioEnBase),
    },
  } as unknown as PrismaService;

  const jwt = {
    signAsync: vi.fn().mockResolvedValue('token-firmado'),
  } as unknown as JwtService;

  const config = { get: vi.fn().mockReturnValue('1h') } as unknown as ConfigService;

  return { service: new AuthService(prisma, jwt, config), prisma, jwt };
}

describe('AuthService', () => {
  it('guarda la contrasena cifrada y nunca la devuelve', async () => {
    const { service, prisma } = construir(null);

    const usuario = await service.registro({
      email: 'Bodega@AITEC.edu.ec',
      nombre: 'Ana Bodega',
      password: 'clave-de-prueba-larga',
    });

    const datos = (prisma.usuario.create as unknown as { mock: { calls: any[][] } })
      .mock.calls[0][0].data;

    expect(datos.passwordHash).not.toBe('clave-de-prueba-larga');
    expect(await bcrypt.compare('clave-de-prueba-larga', datos.passwordHash)).toBe(
      true,
    );
    expect(usuario).not.toHaveProperty('passwordHash');
  });

  it('guarda el correo en minusculas para que no haya cuentas duplicadas', async () => {
    const { service, prisma } = construir(null);

    await service.registro({
      email: 'Bodega@AITEC.edu.ec',
      nombre: 'Ana Bodega',
      password: 'clave-de-prueba-larga',
    });

    const datos = (prisma.usuario.create as unknown as { mock: { calls: any[][] } })
      .mock.calls[0][0].data;
    expect(datos.email).toBe('bodega@aitec.edu.ec');
  });

  // Nadie puede registrarse como ADMIN: el rol no sale del DTO.
  it('no deja que el registro elija el rol', async () => {
    const { service, prisma } = construir(null);

    await service.registro({
      email: 'a@aitec.edu.ec',
      nombre: 'A',
      password: 'clave-de-prueba-larga',
    });

    const datos = (prisma.usuario.create as unknown as { mock: { calls: any[][] } })
      .mock.calls[0][0].data;
    expect(datos).not.toHaveProperty('rol');
  });

  it('firma un token con el id, el correo y el rol', async () => {
    const passwordHash = await bcrypt.hash('clave-de-prueba-larga', 10);
    const { service, jwt } = construir({
      id: 7,
      email: 'admin@aitec.edu.ec',
      nombre: 'Admin',
      passwordHash,
      rol: RolUsuario.ADMIN,
      activo: true,
    });

    const resultado = await service.login({
      email: 'admin@aitec.edu.ec',
      password: 'clave-de-prueba-larga',
    });

    expect(jwt.signAsync).toHaveBeenCalledWith({
      sub: 7,
      email: 'admin@aitec.edu.ec',
      rol: RolUsuario.ADMIN,
    });
    expect(resultado.accessToken).toBe('token-firmado');
  });

  it('da el mismo mensaje con clave incorrecta que con correo inexistente', async () => {
    const passwordHash = await bcrypt.hash('la-correcta-es-otra', 10);
    const conUsuario = construir({
      id: 7,
      email: 'a@aitec.edu.ec',
      nombre: 'A',
      passwordHash,
      rol: RolUsuario.BODEGUERO,
      activo: true,
    });
    const sinUsuario = construir(null);

    const malaClave = await conUsuario.service
      .login({ email: 'a@aitec.edu.ec', password: 'clave-equivocada' })
      .catch((e: Error) => e);
    const noExiste = await sinUsuario.service
      .login({ email: 'b@aitec.edu.ec', password: 'clave-equivocada' })
      .catch((e: Error) => e);

    expect(malaClave).toBeInstanceOf(UnauthorizedException);
    expect(noExiste).toBeInstanceOf(UnauthorizedException);
    // Si los mensajes fueran distintos, se podrian averiguar los correos
    // registrados probando uno por uno.
    expect((malaClave as Error).message).toBe((noExiste as Error).message);
  });

  it('no deja entrar a una cuenta desactivada', async () => {
    const passwordHash = await bcrypt.hash('clave-de-prueba-larga', 10);
    const { service } = construir({
      id: 7,
      email: 'a@aitec.edu.ec',
      nombre: 'A',
      passwordHash,
      rol: RolUsuario.BODEGUERO,
      activo: false,
    });

    await expect(
      service.login({ email: 'a@aitec.edu.ec', password: 'clave-de-prueba-larga' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
