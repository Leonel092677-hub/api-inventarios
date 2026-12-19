import { ConflictException, NotFoundException } from '@nestjs/common';
import { MovimientosService } from './movimientos.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { TipoMovimiento } from '../generated/prisma/client.js';

// Doble de la transaccion: $transaction entrega este objeto como tx, que
// es lo que el servicio debe usar. Si el servicio tocara this.prisma en
// vez de tx, estos espias no verian nada y las pruebas fallarian.
function construirPrisma(stockFinal = 20) {
  const tx = {
    producto: {
      updateMany: vi.fn(),
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn().mockResolvedValue({ stock: stockFinal }),
    },
    movimiento: {
      create: vi.fn().mockImplementation(({ data }) => ({ id: 1, ...data })),
    },
  };

  const prisma = {
    $transaction: vi.fn().mockImplementation((cb: (t: typeof tx) => unknown) =>
      cb(tx),
    ),
  } as unknown as PrismaService;

  return { prisma, tx };
}

describe('MovimientosService', () => {
  it('una ENTRADA suma al stock y guarda el stock resultante', async () => {
    const { prisma, tx } = construirPrisma(20);
    tx.producto.updateMany.mockResolvedValue({ count: 1 });
    const service = new MovimientosService(prisma);

    const movimiento = await service.create({
      productoId: 1,
      tipo: TipoMovimiento.ENTRADA,
      cantidad: 20,
    });

    expect(tx.producto.updateMany).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { stock: { increment: 20 } },
    });
    expect(movimiento).toMatchObject({ stockResultante: 20 });
  });

  it('una SALIDA resta con una condicion de stock suficiente', async () => {
    const { prisma, tx } = construirPrisma(15);
    tx.producto.updateMany.mockResolvedValue({ count: 1 });
    const service = new MovimientosService(prisma);

    await service.create({
      productoId: 1,
      tipo: TipoMovimiento.SALIDA,
      cantidad: 5,
    });

    // La condicion gte es la que impide el stock negativo cuando dos
    // salidas llegan a la vez.
    expect(tx.producto.updateMany).toHaveBeenCalledWith({
      where: { id: 1, stock: { gte: 5 } },
      data: { stock: { decrement: 5 } },
    });
  });

  it('rechaza con 409 la salida que supera el stock y no registra nada', async () => {
    const { prisma, tx } = construirPrisma();
    tx.producto.updateMany.mockResolvedValue({ count: 0 });
    tx.producto.findUnique.mockResolvedValue({ stock: 3 });
    const service = new MovimientosService(prisma);

    await expect(
      service.create({
        productoId: 1,
        tipo: TipoMovimiento.SALIDA,
        cantidad: 100,
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.movimiento.create).not.toHaveBeenCalled();
  });

  it('dice cuantas unidades quedan cuando el stock no alcanza', async () => {
    const { prisma, tx } = construirPrisma();
    tx.producto.updateMany.mockResolvedValue({ count: 0 });
    tx.producto.findUnique.mockResolvedValue({ stock: 3 });
    const service = new MovimientosService(prisma);

    await expect(
      service.create({
        productoId: 1,
        tipo: TipoMovimiento.SALIDA,
        cantidad: 100,
      }),
    ).rejects.toThrow(/quedan 3 unidades/);
  });

  it('responde 404 cuando el producto de la salida no existe', async () => {
    const { prisma, tx } = construirPrisma();
    tx.producto.updateMany.mockResolvedValue({ count: 0 });
    tx.producto.findUnique.mockResolvedValue(null);
    const service = new MovimientosService(prisma);

    await expect(
      service.create({
        productoId: 99,
        tipo: TipoMovimiento.SALIDA,
        cantidad: 1,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('responde 404 cuando el producto de la entrada no existe', async () => {
    const { prisma, tx } = construirPrisma();
    tx.producto.updateMany.mockResolvedValue({ count: 0 });
    const service = new MovimientosService(prisma);

    await expect(
      service.create({
        productoId: 99,
        tipo: TipoMovimiento.ENTRADA,
        cantidad: 1,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('hace el movimiento y el cambio de stock dentro de una sola transaccion', async () => {
    const { prisma, tx } = construirPrisma();
    tx.producto.updateMany.mockResolvedValue({ count: 1 });
    const service = new MovimientosService(prisma);

    await service.create({
      productoId: 1,
      tipo: TipoMovimiento.ENTRADA,
      cantidad: 2,
    });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });
});
