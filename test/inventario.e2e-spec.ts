import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { configurarApp } from '../src/configurar-app.js';
import { crearDoblePrisma } from './doble-prisma.js';

// La aplicacion real, con sus pipes, guards y filtros; solo se sustituye
// la capa que habla con Postgres.
let app: NestExpressApplication;
let doble: ReturnType<typeof crearDoblePrisma>;
let tokenAdmin: string;
let tokenBodega: string;

beforeAll(async () => {
  process.env.DATABASE_URL = 'postgresql://pruebas:pruebas@localhost:5432/pruebas';
  process.env.JWT_SECRET = 'secreto-solo-para-pruebas-con-mas-de-32-caracteres';
  process.env.CORS_ORIGIN = 'http://localhost:8080';

  doble = crearDoblePrisma();
  await doble.sembrar();

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(doble.api)
    .compile();

  app = moduleRef.createNestApplication<NestExpressApplication>();
  configurarApp(app);
  await app.init();

  const entrar = async (email: string) => {
    const { body } = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'clave-de-prueba-larga' })
      .expect(200);
    return body.accessToken as string;
  };

  tokenAdmin = await entrar('admin@aitec.edu.ec');
  tokenBodega = await entrar('bodega@aitec.edu.ec');
});

afterAll(async () => {
  await app?.close();
});

const comoAdmin = () => ({ Authorization: `Bearer ${tokenAdmin}` });
const comoBodega = () => ({ Authorization: `Bearer ${tokenBodega}` });

describe('Salud y acceso', () => {
  it('GET /health responde sin token', async () => {
    const { body } = await request(app.getHttpServer()).get('/health').expect(200);
    expect(body).toMatchObject({ status: 'ok', db: 'ok' });
  });

  it('una ruta protegida sin token responde 401', async () => {
    await request(app.getHttpServer()).get('/productos').expect(401);
  });

  it('un token inventado responde 401', async () => {
    await request(app.getHttpServer())
      .get('/productos')
      .set({ Authorization: 'Bearer esto-no-es-un-token' })
      .expect(401);
  });
});

describe('Roles', () => {
  it('un BODEGUERO no puede crear categorias (403)', async () => {
    await request(app.getHttpServer())
      .post('/categorias')
      .set(comoBodega())
      .send({ nombre: 'Prohibida' })
      .expect(403);
  });

  it('un BODEGUERO si puede leer el catalogo', async () => {
    await request(app.getHttpServer())
      .get('/categorias')
      .set(comoBodega())
      .expect(200);
  });
});

describe('Maestras', () => {
  it('un ADMIN crea una categoria y un producto', async () => {
    await request(app.getHttpServer())
      .post('/categorias')
      .set(comoAdmin())
      .send({ nombre: 'Rodamientos', descripcion: 'Bolas y rodillos' })
      .expect(201);

    const { body } = await request(app.getHttpServer())
      .post('/productos')
      .set(comoAdmin())
      .send({
        codigo: 'IN-0001',
        nombre: 'Rodamiento 6204',
        precio: 12.5,
        stockMinimo: 5,
        categoriaId: 1,
      })
      .expect(201);

    // El stock arranca en 0: solo lo mueven los movimientos.
    expect(body.stock).toBe(0);
  });

  it('un codigo repetido responde 409, no 500', async () => {
    await request(app.getHttpServer())
      .post('/productos')
      .set(comoAdmin())
      .send({
        codigo: 'IN-0001',
        nombre: 'Otro distinto',
        precio: 3,
        categoriaId: 1,
      })
      .expect(409);
  });

  it('enviar stock al crear responde 400', async () => {
    await request(app.getHttpServer())
      .post('/productos')
      .set(comoAdmin())
      .send({
        codigo: 'IN-0002',
        nombre: 'Con stock de contrabando',
        precio: 3,
        categoriaId: 1,
        stock: 999,
      })
      .expect(400);
  });

  it('borrar una categoria con productos responde 409', async () => {
    await request(app.getHttpServer())
      .delete('/categorias/1')
      .set(comoAdmin())
      .expect(409);
  });

  it('un id que no es numero responde 400', async () => {
    await request(app.getHttpServer())
      .get('/productos/abc')
      .set(comoAdmin())
      .expect(400);
  });
});

describe('Movimientos', () => {
  it('una ENTRADA sube el stock', async () => {
    await request(app.getHttpServer())
      .post('/movimientos')
      .set(comoBodega())
      .send({ productoId: 1, tipo: 'ENTRADA', cantidad: 20 })
      .expect(201);

    const { body } = await request(app.getHttpServer())
      .get('/productos/1')
      .set(comoBodega())
      .expect(200);

    expect(body.stock).toBe(20);
  });

  it('una SALIDA baja el stock y deja escrito el resultante', async () => {
    const { body } = await request(app.getHttpServer())
      .post('/movimientos')
      .set(comoBodega())
      .send({ productoId: 1, tipo: 'SALIDA', cantidad: 5 })
      .expect(201);

    expect(body.stockResultante).toBe(15);
  });

  it('una SALIDA mayor al stock responde 409 y no mueve nada', async () => {
    await request(app.getHttpServer())
      .post('/movimientos')
      .set(comoBodega())
      .send({ productoId: 1, tipo: 'SALIDA', cantidad: 100 })
      .expect(409);

    const { body } = await request(app.getHttpServer())
      .get('/productos/1')
      .set(comoBodega())
      .expect(200);

    expect(body.stock).toBe(15);
  });

  it('un tipo que no existe responde 400', async () => {
    await request(app.getHttpServer())
      .post('/movimientos')
      .set(comoBodega())
      .send({ productoId: 1, tipo: 'OTRO', cantidad: 1 })
      .expect(400);
  });

  it('una cantidad de cero responde 400', async () => {
    await request(app.getHttpServer())
      .post('/movimientos')
      .set(comoBodega())
      .send({ productoId: 1, tipo: 'ENTRADA', cantidad: 0 })
      .expect(400);
  });

  it('un producto inexistente responde 404', async () => {
    await request(app.getHttpServer())
      .post('/movimientos')
      .set(comoBodega())
      .send({ productoId: 999, tipo: 'ENTRADA', cantidad: 1 })
      .expect(404);
  });

  it('no existe PATCH para un movimiento', async () => {
    await request(app.getHttpServer())
      .patch('/movimientos/1')
      .set(comoAdmin())
      .send({ cantidad: 1 })
      .expect(404);
  });

  it('no existe DELETE para un movimiento', async () => {
    await request(app.getHttpServer())
      .delete('/movimientos/1')
      .set(comoAdmin())
      .expect(404);
  });

  it('la lista se filtra por tipo y trae el meta de paginacion', async () => {
    const { body } = await request(app.getHttpServer())
      .get('/movimientos?tipo=SALIDA&limit=5')
      .set(comoBodega())
      .expect(200);

    expect(body.meta).toMatchObject({ page: 1, limit: 5 });
    expect(body.data.every((m: { tipo: string }) => m.tipo === 'SALIDA')).toBe(true);
  });
});

// CORS decide si el navegador puede leer la respuesta; esta proteccion decide
// si la peticion llega siquiera al controlador. Son dos cosas distintas y la
// segunda no hereda la lista de la primera, asi que conviene fijarla aqui.
describe('Origen cruzado', () => {
  const comoNavegador = (origen: string) => ({
    Origin: origen,
    'Sec-Fetch-Site': 'cross-site',
  });

  it('acepta un POST del origen declarado en CORS_ORIGIN', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .set(comoNavegador('http://localhost:8080'))
      .send({ email: 'admin@aitec.edu.ec', password: 'clave-de-prueba-larga' })
      .expect(200);
  });

  it('rechaza con 403 un POST de un origen que no esta declarado', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .set(comoNavegador('http://sitio-ajeno.example'))
      .send({ email: 'admin@aitec.edu.ec', password: 'clave-de-prueba-larga' })
      .expect(403);
  });

  it('un GET de cualquier origen pasa: no cambia estado', async () => {
    await request(app.getHttpServer())
      .get('/health')
      .set(comoNavegador('http://sitio-ajeno.example'))
      .expect(200);
  });
});

// El contrato con la aplicacion movil no lo cubre ninguna prueba de los dos
// lados por separado: Flutter prueba contra un repositorio en memoria que
// acepta cualquier cosa, y aqui se prueba el DTO que si existe. Estas tres
// fijan el cuerpo exacto que manda la app.
describe('Contrato con la aplicacion movil', () => {
  it('acepta el cuerpo tal como lo envia la app, con unidad y ubicacion', async () => {
    const { body } = await request(app.getHttpServer())
      .post('/productos')
      .set(comoAdmin())
      .send({
        codigo: 'APP-0001',
        nombre: 'Producto creado desde la app',
        precio: 9.9,
        stockMinimo: 2,
        unidad: 'kg',
        ubicacion: 'Pasillo D',
        descripcion: 'Los mismos campos que arma repositorio_api.dart',
        categoriaId: 1,
      })
      .expect(201);

    expect(body).toMatchObject({ unidad: 'kg', ubicacion: 'Pasillo D' });
  });

  it('sin esos campos quedan la unidad por defecto y la ubicacion vacia', async () => {
    const { body } = await request(app.getHttpServer())
      .post('/productos')
      .set(comoAdmin())
      .send({
        codigo: 'APP-0002',
        nombre: 'Producto sin unidad declarada',
        precio: 1.25,
        categoriaId: 1,
      })
      .expect(201);

    expect(body.unidad).toBe('u');
    expect(body.ubicacion).toBeNull();
  });

  it('un campo que el DTO no declara sigue respondiendo 400', async () => {
    await request(app.getHttpServer())
      .post('/productos')
      .set(comoAdmin())
      .send({
        codigo: 'APP-0003',
        nombre: 'Intento de fijar el stock a mano',
        precio: 1,
        categoriaId: 1,
        stock: 999,
      })
      .expect(400);
  });
});
