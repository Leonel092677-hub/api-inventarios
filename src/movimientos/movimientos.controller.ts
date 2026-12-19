import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { Roles } from '../auth/decoradores/roles.decorator.js';
import { RolUsuario } from '../generated/prisma/client.js';
import {
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { MovimientosService } from './movimientos.service.js';
import { CreateMovimientoDto } from './dto/create-movimiento.dto.js';
import { QueryMovimientoDto } from './dto/query-movimiento.dto.js';

// No hay PATCH ni DELETE: un movimiento es un hecho que ya ocurrio.
// Si se registro mal, se corrige con otro movimiento, no borrando el
// historial.
@ApiBearerAuth()
@ApiTags('Movimientos')
@Controller('movimientos')
export class MovimientosController {
  constructor(private readonly movimientosService: MovimientosService) {}

  @Post()
  @Roles(RolUsuario.ADMIN, RolUsuario.BODEGUERO)
  @ApiOperation({ summary: 'Registra un movimiento y mueve el stock' })
  @ApiNotFoundResponse({ description: 'El producto no existe' })
  @ApiConflictResponse({ description: 'Stock insuficiente para la salida' })
  create(@Body() dto: CreateMovimientoDto) {
    return this.movimientosService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Lista paginada con filtros por producto y tipo' })
  findAll(@Query() query: QueryMovimientoDto) {
    return this.movimientosService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Devuelve un movimiento con su producto' })
  @ApiNotFoundResponse({ description: 'El movimiento no existe' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.movimientosService.findOne(id);
  }
}
