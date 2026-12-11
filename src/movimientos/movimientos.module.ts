import { Module } from '@nestjs/common';
import { MovimientosService } from './movimientos.service.js';
import { MovimientosController } from './movimientos.controller.js';

@Module({
  controllers: [MovimientosController],
  providers: [MovimientosService],
})
export class MovimientosModule {}
