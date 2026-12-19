import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateMovimientoDto } from './dto/create-movimiento.dto.js';
import { QueryMovimientoDto } from './dto/query-movimiento.dto.js';
import { Prisma, TipoMovimiento } from '../generated/prisma/client.js';

const INCLUIR_PRODUCTO = {
  producto: { select: { id: true, codigo: true, nombre: true, stock: true } },
};

@Injectable()
export class MovimientosService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Registrar un movimiento son dos cambios: guardar el hecho y mover el
   * stock del producto. Si solo ocurriera uno, el inventario mentiria, asi
   * que ambos van dentro de la misma transaccion.
   *
   * Dentro del callback se usa SIEMPRE tx: lo que se hiciera con
   * this.prisma quedaria fuera de la transaccion y no se desharia.
   */
  create(dto: CreateMovimientoDto) {
    return this.prisma.$transaction(async (tx) => {
      if (dto.tipo === TipoMovimiento.ENTRADA) {
        // Una entrada siempre cabe, solo hace falta que el producto exista.
        const { count } = await tx.producto.updateMany({
          where: { id: dto.productoId },
          data: { stock: { increment: dto.cantidad } },
        });

        if (count === 0) {
          throw new NotFoundException(`El producto ${dto.productoId} no existe`);
        }
      } else {
        // La condicion gte es la que impide el stock negativo. Si se leyera
        // el stock y despues se escribiera, dos salidas simultaneas leerian
        // el mismo valor y las dos pasarian; aqui la base deja pasar solo
        // las que de verdad alcanzan.
        const { count } = await tx.producto.updateMany({
          where: { id: dto.productoId, stock: { gte: dto.cantidad } },
          data: { stock: { decrement: dto.cantidad } },
        });

        if (count === 0) {
          // No cambio nada: hay que averiguar si fue por ausencia o por falta.
          const producto = await tx.producto.findUnique({
            where: { id: dto.productoId },
            select: { stock: true },
          });

          if (!producto) {
            throw new NotFoundException(
              `El producto ${dto.productoId} no existe`,
            );
          }

          throw new ConflictException(
            `Stock insuficiente: quedan ${producto.stock} unidades`,
          );
        }
      }

      // Se lee dentro de la transaccion, asi que es el stock ya movido.
      const producto = await tx.producto.findUniqueOrThrow({
        where: { id: dto.productoId },
        select: { stock: true },
      });

      // Si esta creacion fallara, el cambio de stock tambien se desharia.
      return tx.movimiento.create({
        data: {
          productoId: dto.productoId,
          tipo: dto.tipo,
          cantidad: dto.cantidad,
          motivo: dto.motivo,
          stockResultante: producto.stock,
        },
        include: INCLUIR_PRODUCTO,
      });
    });
  }

  async findAll(query: QueryMovimientoDto) {
    const { page = 1, limit = 10, productoId, tipo } = query;

    const where: Prisma.MovimientoWhereInput = {
      ...(productoId && { productoId }),
      ...(tipo && { tipo }),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.movimiento.findMany({
        where,
        include: INCLUIR_PRODUCTO,
        // Lo mas reciente primero: es lo que mira quien revisa la bodega.
        orderBy: { id: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.movimiento.count({ where }),
    ]);

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: number) {
    const movimiento = await this.prisma.movimiento.findUnique({
      where: { id },
      include: INCLUIR_PRODUCTO,
    });

    if (!movimiento) {
      throw new NotFoundException(`El movimiento ${id} no existe`);
    }

    return movimiento;
  }
}
