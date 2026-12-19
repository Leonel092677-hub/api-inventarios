import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service.js';
import { RegistroDto } from './dto/registro.dto.js';
import { LoginDto } from './dto/login.dto.js';

// 10 rondas: suficiente para que probar claves por fuerza bruta sea caro
// y bastante rapido para que el login no se sienta lento.
const RONDAS = 10;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async registro(dto: RegistroDto) {
    const passwordHash = await bcrypt.hash(dto.password, RONDAS);

    // El rol no se toma del DTO: queda el BODEGUERO por defecto.
    const usuario = await this.prisma.usuario.create({
      data: {
        email: dto.email.toLowerCase(),
        nombre: dto.nombre,
        passwordHash,
      },
      select: { id: true, email: true, nombre: true, rol: true },
    });

    return usuario;
  }

  async login(dto: LoginDto) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { email: dto.email.toLowerCase() },
    });

    // El mismo mensaje para "no existe" y para "clave incorrecta": si
    // fueran distintos, cualquiera podria averiguar que correos existen.
    const correcta =
      usuario?.activo === true &&
      (await bcrypt.compare(dto.password, usuario.passwordHash));

    if (!correcta || !usuario) {
      throw new UnauthorizedException('Credenciales invalidas');
    }

    // En el token solo va lo necesario para autorizar. Un JWT se puede
    // leer sin la clave, asi que nada secreto entra aqui.
    const token = await this.jwt.signAsync({
      sub: usuario.id,
      email: usuario.email,
      rol: usuario.rol,
    });

    return {
      accessToken: token,
      expiresIn: this.config.get<string>('JWT_EXPIRES_IN') ?? '1h',
      usuario: {
        id: usuario.id,
        email: usuario.email,
        nombre: usuario.nombre,
        rol: usuario.rol,
      },
    };
  }

  // El perfil se lee de la base, no del token: si un ADMIN desactivo la
  // cuenta hace un minuto, aqui ya se nota.
  async perfil(id: number) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id },
      select: { id: true, email: true, nombre: true, rol: true, activo: true },
    });

    if (!usuario) {
      throw new UnauthorizedException('La cuenta ya no existe');
    }

    return usuario;
  }
}
