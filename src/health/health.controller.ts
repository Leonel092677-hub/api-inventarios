import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

// Render y el monitor de la app preguntan por aqui para saber si la API vive.
@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'Comprueba que la API responde' })
  check() {
    return { status: 'ok', fecha: new Date().toISOString() };
  }
}
