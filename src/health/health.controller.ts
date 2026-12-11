import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service.js';
import { Publico } from '../auth/decoradores/publico.decorator.js';

// Render y la app movil preguntan por aqui para saber si la API vive.
// No basta con que el proceso responda: tambien tiene que llegar a la base.
// Publico: Render pregunta por aqui sin token.
@Publico()
@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Comprueba que la API y la base de datos responden' })
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok', db: 'ok', fecha: new Date().toISOString() };
    } catch {
      // Sin detalles del error: la salud es publica y no debe filtrar la conexion.
      return { status: 'ok', db: 'error', fecha: new Date().toISOString() };
    }
  }
}
