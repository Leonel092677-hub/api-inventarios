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
import { CategoriasService } from './categorias.service.js';
import { CreateCategoriaDto } from './dto/create-categoria.dto.js';
import { UpdateCategoriaDto } from './dto/update-categoria.dto.js';
import { QueryCategoriaDto } from './dto/query-categoria.dto.js';

// Leer lo puede hacer cualquier usuario con sesion; crear, cambiar y
// borrar el catalogo, solo un ADMIN.
@ApiBearerAuth()
@ApiTags('Categorias')
@Controller('categorias')
export class CategoriasController {
  constructor(private readonly categoriasService: CategoriasService) {}

  @Post()
  @Roles(RolUsuario.ADMIN)
  @ApiOperation({ summary: 'Crea una categoria' })
  @ApiConflictResponse({ description: 'Ya existe una categoria con ese nombre' })
  create(@Body() dto: CreateCategoriaDto) {
    return this.categoriasService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Lista paginada de categorias' })
  findAll(@Query() query: QueryCategoriaDto) {
    return this.categoriasService.findAll(query);
  }

  // ParseIntPipe rechaza /categorias/abc con 400 antes de tocar la base.
  @Get(':id')
  @ApiOperation({ summary: 'Devuelve una categoria y cuantos productos tiene' })
  @ApiNotFoundResponse({ description: 'La categoria no existe' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.categoriasService.findOne(id);
  }

  @Patch(':id')
  @Roles(RolUsuario.ADMIN)
  @ApiOperation({ summary: 'Actualiza una categoria' })
  @ApiNotFoundResponse({ description: 'La categoria no existe' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCategoriaDto,
  ) {
    return this.categoriasService.update(id, dto);
  }

  @Delete(':id')
  @Roles(RolUsuario.ADMIN)
  @ApiOperation({ summary: 'Elimina una categoria sin productos' })
  @ApiConflictResponse({ description: 'La categoria tiene productos' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.categoriasService.remove(id);
  }
}
