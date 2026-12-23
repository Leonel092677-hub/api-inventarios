import * as bcrypt from 'bcryptjs';
import {
  Prisma,
  RolUsuario,
  TipoMovimiento,
} from '../src/generated/prisma/client.js';

/**
 * Doble en memoria de PrismaService para las pruebas e2e.
 *
 * Las pruebas levantan la aplicacion completa (pipes, guards, filtros y
 * rutas reales) y solo sustituyen la capa que habla con Postgres. Asi se
 * comprueban los contratos HTTP y las reglas de negocio sin depender de
 * una base externa ni de credenciales.
 *
 * Para correrlas contra Supabase de verdad basta con no sustituir este
 * proveedor y apuntar DATABASE_URL a la base de pruebas.
 */
export function crearDoblePrisma() {
  const estado = {
    categorias: [] as any[],
    productos: [] as any[],
    movimientos: [] as any[],
    usuarios: [] as any[],
    secuencia: { categoria: 0, producto: 0, movimiento: 0, usuario: 0 },
  };

  // Prisma trata una clave con undefined como "no enviada" y deja que
  // actue el valor por defecto de la columna. Sin esto, el doble la
  // escribiria como undefined y pisaria ese valor.
  const sinIndefinidos = (data: any) =>
    Object.fromEntries(
      Object.entries(data ?? {}).filter(([, v]) => v !== undefined),
    );

  // Tiene que ser el error real de Prisma: el PrismaExceptionFilter lo
  // reconoce por su clase, no por el nombre.
  const errorPrisma = (code: string) =>
    new Prisma.PrismaClientKnownRequestError(`Simulado ${code}`, {
      code,
      clientVersion: 'pruebas',
    });

  const filtrar = (filas: any[], where: any = {}) =>
    filas.filter((f) =>
      Object.entries(where).every(([campo, cond]: [string, any]) => {
        if (cond === undefined) return true;
        if (cond && typeof cond === 'object') {
          if ('gte' in cond) return f[campo] >= cond.gte;
          if ('contains' in cond)
            return String(f[campo] ?? '')
              .toLowerCase()
              .includes(String(cond.contains).toLowerCase());
        }
        if (campo === 'OR') return true;
        return f[campo] === cond;
      }),
    );

  const api = {
    estado,

    $queryRaw: async () => [{ '?column?': 1 }],
    $transaction: async (arg: any) =>
      typeof arg === 'function' ? arg(api) : Promise.all(arg),

    categoria: {
      create: async ({ data }: any) => {
        if (estado.categorias.some((c) => c.nombre === data.nombre)) {
          throw errorPrisma('P2002');
        }
        const fila = {
          id: ++estado.secuencia.categoria,
          descripcion: null,
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        estado.categorias.push(fila);
        return fila;
      },
      findMany: async ({ where, skip = 0, take = 10 }: any = {}) =>
        filtrar(estado.categorias, where).slice(skip, skip + take),
      count: async ({ where }: any = {}) => filtrar(estado.categorias, where).length,
      findUnique: async ({ where }: any) =>
        estado.categorias.find((c) => c.id === where.id) ?? null,
      update: async ({ where, data }: any) => {
        const fila = estado.categorias.find((c) => c.id === where.id);
        Object.assign(fila, data);
        return fila;
      },
      delete: async ({ where }: any) => {
        if (estado.productos.some((p) => p.categoriaId === where.id)) {
          throw errorPrisma('P2003');
        }
        const i = estado.categorias.findIndex((c) => c.id === where.id);
        return estado.categorias.splice(i, 1)[0];
      },
    },

    producto: {
      fields: { stockMinimo: 'stockMinimo' },
      create: async ({ data }: any) => {
        if (estado.productos.some((p) => p.codigo === data.codigo)) {
          throw errorPrisma('P2002');
        }
        if (!estado.categorias.some((c) => c.id === data.categoriaId)) {
          throw errorPrisma('P2003');
        }
        const fila = {
          id: ++estado.secuencia.producto,
          descripcion: null,
          stock: 0,
          stockMinimo: 0,
          // Los mismos valores por defecto que pone la base.
          unidad: 'u',
          ubicacion: null,
          activo: true,
          // Prisma ignora las claves con undefined y deja actuar al valor
          // por defecto de la columna; el doble tiene que hacer lo mismo.
          ...sinIndefinidos(data),
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        estado.productos.push(fila);
        return fila;
      },
      findMany: async ({ where, skip = 0, take = 10 }: any = {}) =>
        filtrar(estado.productos, where).slice(skip, skip + take),
      count: async ({ where }: any = {}) => filtrar(estado.productos, where).length,
      findUnique: async ({ where }: any) =>
        estado.productos.find((p) => p.id === where.id) ?? null,
      findUniqueOrThrow: async ({ where }: any) => {
        const fila = estado.productos.find((p) => p.id === where.id);
        if (!fila) throw errorPrisma('P2025');
        return fila;
      },
      update: async ({ where, data }: any) => {
        const fila = estado.productos.find((p) => p.id === where.id);
        Object.assign(fila, data);
        return fila;
      },
      updateMany: async ({ where, data }: any) => {
        const filas = filtrar(estado.productos, where);
        for (const fila of filas) {
          if (data.stock?.increment) fila.stock += data.stock.increment;
          if (data.stock?.decrement) fila.stock -= data.stock.decrement;
        }
        return { count: filas.length };
      },
      delete: async ({ where }: any) => {
        if (estado.movimientos.some((m) => m.productoId === where.id)) {
          throw errorPrisma('P2003');
        }
        const i = estado.productos.findIndex((p) => p.id === where.id);
        return estado.productos.splice(i, 1)[0];
      },
    },

    movimiento: {
      create: async ({ data }: any) => {
        const fila = {
          id: ++estado.secuencia.movimiento,
          motivo: null,
          ...data,
          fecha: new Date(),
          createdAt: new Date(),
        };
        estado.movimientos.push(fila);
        return fila;
      },
      findMany: async ({ where, skip = 0, take = 10 }: any = {}) =>
        filtrar(estado.movimientos, where).slice(skip, skip + take),
      count: async ({ where }: any = {}) => filtrar(estado.movimientos, where).length,
      findUnique: async ({ where }: any) =>
        estado.movimientos.find((m) => m.id === where.id) ?? null,
    },

    usuario: {
      create: async ({ data, select }: any) => {
        if (estado.usuarios.some((u) => u.email === data.email)) {
          throw errorPrisma('P2002');
        }
        const fila = {
          id: ++estado.secuencia.usuario,
          rol: RolUsuario.BODEGUERO,
          activo: true,
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        estado.usuarios.push(fila);
        return select
          ? Object.fromEntries(Object.keys(select).map((k) => [k, fila[k]]))
          : fila;
      },
      findUnique: async ({ where, select }: any) => {
        const fila = estado.usuarios.find(
          (u) => u.email === where.email || u.id === where.id,
        );
        if (!fila) return null;
        return select
          ? Object.fromEntries(Object.keys(select).map((k) => [k, fila[k]]))
          : fila;
      },
    },
  };

  // Un ADMIN y un BODEGUERO listos para las pruebas.
  const sembrar = async () => {
    const passwordHash = await bcrypt.hash('clave-de-prueba-larga', 10);
    estado.usuarios.push(
      {
        id: ++estado.secuencia.usuario,
        email: 'admin@aitec.edu.ec',
        nombre: 'Admin',
        passwordHash,
        rol: RolUsuario.ADMIN,
        activo: true,
      },
      {
        id: ++estado.secuencia.usuario,
        email: 'bodega@aitec.edu.ec',
        nombre: 'Bodega',
        passwordHash,
        rol: RolUsuario.BODEGUERO,
        activo: true,
      },
    );
  };

  return { api, estado, sembrar, TipoMovimiento };
}
