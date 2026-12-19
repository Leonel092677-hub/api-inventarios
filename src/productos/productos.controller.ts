import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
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
import { ProductosService } from './productos.service.js';
import { CreateProductoDto } from './dto/create-producto.dto.js';
import { UpdateProductoDto } from './dto/update-producto.dto.js';
import { QueryProductoDto } from './dto/query-producto.dto.js';

// Leer lo puede hacer cualquier usuario con sesion; crear, cambiar y
// borrar el catalogo, solo un ADMIN.
@ApiBearerAuth()
@ApiTags('Productos')
@Controller('productos')
export class ProductosController {
  constructor(private readonly productosService: ProductosService) {}

  @Post()
  @Roles(RolUsuario.ADMIN)
  @ApiOperation({ summary: 'Crea un producto (el stock arranca en 0)' })
  @ApiConflictResponse({ description: 'Codigo repetido o categoria inexistente' })
  create(@Body() dto: CreateProductoDto) {
    return this.productosService.create(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Lista paginada con busqueda, categoria y productos bajo minimo',
  })
  findAll(@Query() query: QueryProductoDto) {
    return this.productosService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Devuelve un producto con su categoria' })
  @ApiNotFoundResponse({ description: 'El producto no existe' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.productosService.findOne(id);
  }

  @Patch(':id')
  @Roles(RolUsuario.ADMIN)
  @ApiOperation({ summary: 'Actualiza un producto (no el stock)' })
  @ApiNotFoundResponse({ description: 'El producto no existe' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateProductoDto) {
    return this.productosService.update(id, dto);
  }

  @Delete(':id')
  @Roles(RolUsuario.ADMIN)
  @ApiOperation({ summary: 'Elimina un producto sin movimientos' })
  @ApiConflictResponse({ description: 'El producto tiene movimientos' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.productosService.remove(id);
  }
}
