import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateCategoriaDto } from './dto/create-categoria.dto.js';
import { UpdateCategoriaDto } from './dto/update-categoria.dto.js';
import { QueryCategoriaDto } from './dto/query-categoria.dto.js';
import { Prisma } from '../generated/prisma/client.js';

@Injectable()
export class CategoriasService {
  constructor(private readonly prisma: PrismaService) {}

  // Sin try/catch: un nombre repetido lo convierte el PrismaExceptionFilter
  // en 409. Atraparlo aqui repetiria esa logica en cada metodo.
  create(dto: CreateCategoriaDto) {
    return this.prisma.categoria.create({ data: dto });
  }

  async findAll(query: QueryCategoriaDto) {
    const { page = 1, limit = 10, search } = query;

    const where: Prisma.CategoriaWhereInput = {
      ...(search && { nombre: { contains: search, mode: 'insensitive' } }),
    };

    // Las dos consultas van juntas para que el total corresponda a la
    // misma foto de la tabla que la pagina devuelta.
    const [data, total] = await this.prisma.$transaction([
      this.prisma.categoria.findMany({
        where,
        orderBy: { id: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.categoria.count({ where }),
    ]);

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: number) {
    const categoria = await this.prisma.categoria.findUnique({
      where: { id },
      include: { _count: { select: { productos: true } } },
    });

    if (!categoria) {
      throw new NotFoundException(`La categoria ${id} no existe`);
    }

    return categoria;
  }

  async update(id: number, dto: UpdateCategoriaDto) {
    await this.findOne(id);
    return this.prisma.categoria.update({ where: { id }, data: dto });
  }

  // Si la categoria tiene productos, la clave foranea es RESTRICT y Prisma
  // lanza P2003: el filtro lo devuelve como 409, no como 500.
  async remove(id: number) {
    await this.findOne(id);
    return this.prisma.categoria.delete({ where: { id } });
  }
}
