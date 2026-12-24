import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service.js';
import { RolUsuario } from '../generated/prisma/client.js';

// Las mismas rondas que el registro normal.
const RONDAS = 10;

export type ResultadoArranque =
  | 'creado'
  | 'ya-existe'
  | 'sin-configurar'
  | 'fallo';

/**
 * Crea el administrador al arrancar, si no lo hay.
 *
 * Hace falta porque el registro publico no acepta el campo "rol": todo el
 * que se registra queda como BODEGUERO, a proposito. Sin esto, una base
 * recien creada no tendria ningun ADMIN y no habria forma de hacer uno
 * sin entrar a la base a mano.
 *
 * El correo y la clave vienen del entorno. No hay valores por defecto: una
 * clave escrita en el codigo estaria en el repositorio, que es justo lo
 * que no puede pasar.
 */
@Injectable()
export class ArranqueAdminService implements OnApplicationBootstrap {
  private readonly log = new Logger('ArranqueAdmin');

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async onApplicationBootstrap() {
    await this.crearAdminSiHaceFalta();
  }

  async crearAdminSiHaceFalta(): Promise<ResultadoArranque> {
    const email = this.config.get<string>('ADMIN_EMAIL')?.trim().toLowerCase();
    const password = this.config.get<string>('ADMIN_PASSWORD');

    if (!email || !password) {
      this.log.warn(
        'ADMIN_EMAIL o ADMIN_PASSWORD sin definir: no se crea ningun administrador.',
      );
      return 'sin-configurar';
    }

    try {
      const existente = await this.prisma.usuario.findUnique({
        where: { email },
        select: { id: true, rol: true },
      });

      // Si la cuenta ya esta, no se toca: ni la clave ni el rol. Volver a
      // arrancar la API no debe poder cambiarle la clave a nadie.
      if (existente) {
        this.log.log(`El administrador ${email} ya existe: no se modifica.`);
        return 'ya-existe';
      }

      await this.prisma.usuario.create({
        data: {
          email,
          nombre: this.config.get<string>('ADMIN_NOMBRE') ?? 'Administrador',
          passwordHash: await bcrypt.hash(password, RONDAS),
          rol: RolUsuario.ADMIN,
        },
      });

      this.log.log(`Administrador ${email} creado.`);
      return 'creado';
    } catch (error) {
      // Si la base no responde al arrancar, la API tiene que levantarse
      // igual: /health debe contestar para que Render no la de por muerta.
      this.log.error(
        `No se pudo preparar el administrador: ${(error as Error).message}`,
      );
      return 'fallo';
    }
  }
}
