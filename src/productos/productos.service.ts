import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateProductoDto } from './dto/create-producto.dto.js';
import { UpdateProductoDto } from './dto/update-producto.dto.js';
import { QueryProductoDto } from './dto/query-producto.dto.js';
import { Prisma } from '../generated/prisma/client.js';

// Devolver solo lo necesario de la categoria evita arrastrar sus fechas
// en cada producto de la lista.
const INCLUIR_CATEGORIA = {
  categoria: { select: { id: true, nombre: true } },
};

@Injectable()
export class ProductosService {
  constructor(private readonly prisma: PrismaService) {}

  // Si la categoria no existe, Prisma lanza P2003 y el filtro responde 409.
  create(dto: CreateProductoDto) {
    return this.prisma.producto.create({
      data: dto,
      include: INCLUIR_CATEGORIA,
    });
  }

  async findAll(query: QueryProductoDto) {
    const {
      page = 1,
      limit = 10,
      search,
      categoriaId,
      bajoStock,
      activo,
    } = query;

    const where: Prisma.ProductoWhereInput = {
      ...(categoriaId && { categoriaId }),
      ...(activo !== undefined && { activo }),
      ...(search && {
        OR: [
          { nombre: { contains: search, mode: 'insensitive' } },
          { codigo: { contains: search, mode: 'insensitive' } },
        ],
      }),
      // Comparar dos columnas de la misma fila necesita la forma cruda
      // de Prisma; el valor no viene del cliente, asi que no hay inyeccion.
      ...(bajoStock && {
        stock: { lte: this.prisma.producto.fields.stockMinimo },
      }),
    };

    // La lista y el total se leen juntos para que el meta no quede
    // desfasado si alguien inserta un producto entre las dos consultas.
    const [data, total] = await this.prisma.$transaction([
      this.prisma.producto.findMany({
        where,
        include: INCLUIR_CATEGORIA,
        orderBy: { id: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.producto.count({ where }),
    ]);

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: number) {
    const producto = await this.prisma.producto.findUnique({
      where: { id },
      include: INCLUIR_CATEGORIA,
    });

    if (!producto) {
      throw new NotFoundException(`El producto ${id} no existe`);
    }

    return producto;
  }

  async update(id: number, dto: UpdateProductoDto) {
    await this.findOne(id);
    return this.prisma.producto.update({
      where: { id },
      data: dto,
      include: INCLUIR_CATEGORIA,
    });
  }

  // Si ya tiene movimientos, la clave foranea impide borrarlo y el filtro
  // responde 409: el historial del inventario no se pierde por un borrado.
  async remove(id: number) {
    await this.findOne(id);
    return this.prisma.producto.delete({ where: { id } });
  }
}
