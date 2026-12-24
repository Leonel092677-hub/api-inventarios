# api-inventarios

API RESTful de gestión de inventarios construida con **NestJS 12**,
**Prisma 7** y **PostgreSQL (Supabase)**. Es el proyecto del examen final del
curso de Frameworks del Instituto Superior Tecnológico Almirante Illingworth
(AITEC), y es la API que consume la app móvil de inventarios del curso de
Aplicaciones Móviles.

| | |
|---|---|
| **URL** | https://api-inventarios-nnmo.onrender.com |
| **Estado del servicio** | https://api-inventarios-nnmo.onrender.com/health |
| **Documentación interactiva** | https://api-inventarios-nnmo.onrender.com/docs |
| **App que la consume** | https://github.com/Leonel092677-hub/inventarios_app |

La documentación de Swagger se publica en `/docs`. En local se levanta sola;
en el servidor el código la cierra por omisión, porque sería un mapa completo
de la API para cualquiera que lo pidiera, y se abre a propósito con
`SWAGGER_ENABLED=true`. Está abierta para que se pueda revisar la API sin
clonar el repositorio. Ver la forma de un endpoint no da acceso a él: todas
las rutas salvo `/health`, `/auth/registro` y `/auth/login` siguen pidiendo
token, y las de escritura siguen pidiendo rol.

> Plan gratuito de Render: tras un rato sin uso el servicio se apaga y la
> primera petición puede tardar cerca de un minuto. La segunda responde
> normal.

## Equipo

| Integrante | GitHub |
|---|---|
| Leonel Alejandro Zambrano Uriña | @Leonel092677-hub |
| Edwin Ismael García García | @Ismael-AITEC |
| Nallely Johanna Zurita Mosquera | @Nallely-AITEC |

## Cómo ejecutarlo

```bash
npm install
cp .env.example .env          # completa DATABASE_URL, DIRECT_URL y JWT_SECRET
npx prisma migrate deploy     # aplica las cinco migraciones
npm run start:dev
```

La API arranca en `http://localhost:3000`. Si falta una variable o el
`JWT_SECRET` tiene menos de 32 caracteres, **no arranca** y el mensaje dice
cuál es el problema.

| Comando | Qué hace |
|---|---|
| `npm run start:dev` | Levanta la API recargando al guardar |
| `npm run build` | Compila a `dist/` |
| `npm run lint` | Pasa oxlint con comprobación de tipos |
| `npm test` | 31 pruebas unitarias |
| `npm run test:e2e` | 25 pruebas sobre la pila HTTP completa |

## Modelo de datos

Cuatro tablas, cada una con su migración propia en `prisma/migrations/`:

| Tabla | Tipo | Qué guarda |
|---|---|---|
| `Categoria` | maestra | Agrupa productos. `nombre` único |
| `Producto` | maestra | Lo que hay en bodega. `codigo` único, `precio` `Decimal(10,2)` |
| `Movimiento` | **transaccional** | Entradas y salidas. No se edita ni se borra |
| `Usuario` | maestra | Cuentas con `passwordHash` y rol |

Decisiones que conviene explicar:

- **`precio` es `Decimal(10,2)`, no `Float`.** Un `Float` no representa `0.10`
  exactamente y los centavos se van desviando al sumar.
- **`@@index([categoriaId])` en `Producto` y `@@index([productoId])` en
  `Movimiento`.** Son las columnas por las que se filtra; sin el índice,
  Postgres recorre la tabla entera.
- **`ON DELETE RESTRICT`.** Borrar una categoría con productos, o un producto
  con movimientos, responde `409`: el historial del inventario no desaparece
  por un borrado descuidado.
- **El `stock` no está en el DTO de creación de productos.** El stock es el
  resultado de los movimientos, no un dato que el cliente pueda escribir. Si
  alguien lo envía igual, `forbidNonWhitelisted` responde `400`.

## Endpoints

Todo exige token salvo lo marcado como público.

### Auth

| Método | Ruta | Acceso | Qué hace |
|---|---|---|---|
| POST | `/auth/registro` | público | Crea una cuenta con rol `BODEGUERO` |
| POST | `/auth/login` | público | Devuelve el token (`200`, no `201`) |
| GET | `/auth/perfil` | con sesión | Datos de la cuenta del token |

### Categorías

| Método | Ruta | Acceso |
|---|---|---|
| POST | `/categorias` | `ADMIN` |
| GET | `/categorias?page&limit&search` | con sesión |
| GET | `/categorias/:id` | con sesión |
| PATCH | `/categorias/:id` | `ADMIN` |
| DELETE | `/categorias/:id` | `ADMIN` |

### Productos

| Método | Ruta | Acceso |
|---|---|---|
| POST | `/productos` | `ADMIN` |
| GET | `/productos?page&limit&search&categoriaId&bajoStock&activo` | con sesión |
| GET | `/productos/:id` | con sesión |
| PATCH | `/productos/:id` | `ADMIN` |
| DELETE | `/productos/:id` | `ADMIN` |

### Movimientos

| Método | Ruta | Acceso |
|---|---|---|
| POST | `/movimientos` | `ADMIN` o `BODEGUERO` |
| GET | `/movimientos?page&limit&productoId&tipo` | con sesión |
| GET | `/movimientos/:id` | con sesión |

**No hay `PATCH` ni `DELETE` de movimientos**, a propósito: un movimiento es
un hecho que ya ocurrió. Si se registró mal, se corrige con otro movimiento,
no borrando el historial.

### Salud

| Método | Ruta | Acceso |
|---|---|---|
| GET | `/health` | público |

Devuelve `{ status, db, fecha }`. El `db` sale de un `SELECT 1` real, así que
distingue «la API responde» de «la API llega a la base».

## Roles

| | `ADMIN` | `BODEGUERO` |
|---|---|---|
| Leer catálogo y movimientos | sí | sí |
| Crear, cambiar y borrar categorías y productos | sí | **no** (`403`) |
| Registrar movimientos | sí | sí |

El rol **no viaja en el cuerpo del registro**: el DTO no tiene ese campo, así
que nadie puede darse de alta como `ADMIN`. El rol que vale es el que firmó
la API dentro del token; si alguien lo edita, `verifyAsync` falla y la
respuesta es `401`.

`401` es «no sé quién eres»; `403`, «sé quién eres y tu rol no alcanza».

### El primer administrador

Como el registro público no acepta el campo `rol`, una base recién creada no
tendría ningún `ADMIN`, y no habría forma de hacer uno sin entrar a la base a
mano. Por eso la API lo crea al arrancar:

| Al arrancar | Qué hace |
|---|---|
| `ADMIN_EMAIL` o `ADMIN_PASSWORD` sin definir | No crea nada, y lo deja escrito en el log |
| Esa cuenta ya existe | **No la toca**: ni la clave ni el rol |
| No existe | La crea con rol `ADMIN` y la clave cifrada con bcrypt |
| La base no responde | Lo registra y la API arranca igual, para que `/health` conteste |

**No hay ninguna clave por defecto en el código.** Si la hubiera, estaría en
el repositorio y cualquiera que lo abriera podría entrar. `ADMIN_PASSWORD`
necesita 12 caracteres o más; con una más corta la API no arranca y el
mensaje dice por qué.

Volver a arrancar la API **nunca** le cambia la clave a una cuenta que ya
existe, ni promueve a nadie. Si la clave se olvida, se cambia en la base, no
reiniciando el servicio.

## La regla transaccional


`POST /movimientos` toca dos cosas: guarda el movimiento y mueve el stock del
producto. Si ocurriera solo una, el inventario mentiría. Las dos van dentro
del mismo `prisma.$transaction`, y dentro del callback se usa **siempre `tx`**
(lo que se hiciera con `this.prisma` quedaría fuera de la transacción y no se
desharía).

La salida no lee el stock y después escribe. Usa una actualización
condicional:

```ts
const { count } = await tx.producto.updateMany({
  where: { id: dto.productoId, stock: { gte: dto.cantidad } },
  data: { stock: { decrement: dto.cantidad } },
});
```

Si se leyera primero, dos salidas simultáneas leerían el mismo stock y las dos
pasarían, dejándolo negativo. Con la condición `gte` dentro de la escritura, la
base deja pasar solo las que de verdad alcanzan. Cuando `count` es `0` se
averigua por qué: producto inexistente → `404`; stock insuficiente → `409`.

### Experimento de rollback

Hecho el 24 de diciembre de 2026 contra la base real, PostgreSQL 17.12 en
Supabase, con un producto de laboratorio creado para esto y borrado al
terminar.

En `movimientos.service.ts`, después de `tx.movimiento.create(...)` y antes de
cerrar la transacción, se añadió temporalmente `throw new Error('boom')`. Con
el servidor local apuntando a esa base se lanzó una `ENTRADA` de 7 unidades
sobre un producto con 10 en stock y ningún movimiento.

| Qué se midió | Resultado |
|---|---|
| Respuesta de la API | `500` · `{"statusCode":500,"message":"Internal server error"}` |
| En el log del servidor | `POST /movimientos 500 758ms` y `ERROR [ExceptionsHandler] Error: boom` |
| Stock antes / después | `10` / `10` |
| Movimientos antes / después | `0` / `0` |

Cuando saltó el error, el `increment` del stock ya se había ejecutado y la
fila del movimiento ya existía. Postgres deshizo las dos. Si el cambio de
stock viviera fuera de `$transaction`, el producto habría quedado con 17
unidades que ningún movimiento explica. Después se quitó el `throw` y se
volvió a compilar; el código del repositorio es el de siempre.

### Prueba de concurrencia

Con el mismo producto en stock 10 se enviaron a la vez seis salidas de 5
unidades, las seis en un solo `Promise.all` para que salieran juntas:

```js
const cuerpo = JSON.stringify({ productoId: 50, tipo: 'SALIDA', cantidad: 5 });
const enviar = () => fetch('http://localhost:3000/movimientos', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  body: cuerpo,
}).then((r) => r.status);

console.log((await Promise.all(Array.from({ length: 6 }, enviar))).sort().join(', '));
```

| Qué se midió | Resultado |
|---|---|
| Códigos devueltos | `201, 201, 409, 409, 409, 409` |
| Mensaje de los cuatro rechazos | `Stock insuficiente: quedan 0 unidades` |
| Stock final | `0` · nunca negativo |
| Movimientos guardados | `2` |
| Duración de las seis | 2.137 ms |

Solo dos salidas caben en 10 unidades y solo dos pasaron. Las otras cuatro
encontraron la condición `stock >= 5` ya incumplida dentro del propio
`updateMany`, así que `count` llegó en `0` y el servicio respondió `409` sin
tocar nada. Si el servicio leyera el stock y después escribiera, las seis
habrían leído 10, las seis habrían pasado y el producto habría terminado en
`-20`.

## Seguridad

| Defensa | Dónde | Por qué |
|---|---|---|
| Contraseñas con `bcrypt`, 10 rondas | `auth.service.ts` | Probar claves por fuerza bruta sale caro |
| JWT con vencimiento | `auth.module.ts` | Un token robado deja de servir |
| Guards globales `APP_GUARD` | `app.module.ts` | Todo cerrado por omisión: olvidar un decorador deja la ruta cerrada, no abierta |
| `useSecurityHeaders()` | `configurar-app.ts` | Las mismas cabeceras que helmet 8 (CSP, `nosniff`, sin `X-Powered-By`) |
| `enableCsrfProtection()` | `main.ts` | Para las rutas que se usen desde formulario |
| CORS por `CORS_ORIGIN` | `configurar-app.ts` | Un `*` dejaría que cualquier página hablara con la API desde el navegador de un usuario con sesión |
| `ThrottlerGuard` 100/min, login 5/min | `app.module.ts`, `auth.controller.ts` | Probar claves a ciegas deja de ser práctico |
| `compression()` y `trust proxy` | `configurar-app.ts` | Respuestas más pequeñas; sin `trust proxy` el límite vería la IP del proxy de Render para todos |
| Row Level Security | `migrations/..._rls` | Si se filtrara la clave anónima de Supabase, su API pública no vería ninguna fila |
| Nada de secretos en el repo | `.gitignore`, `.env.example` | `.env` nunca se sube; en Render los valores van en el panel |

El mensaje del login es el mismo ante correo inexistente y ante clave
incorrecta: si fueran distintos, cualquiera podría averiguar qué correos están
registrados probando uno por uno. Hay una prueba que lo comprueba.

### Inyección SQL

El proyecto no construye SQL concatenando texto. La única consulta cruda es
`` this.prisma.$queryRaw`SELECT 1` `` en `/health`, escrita como plantilla
etiquetada: Prisma la manda como consulta con parámetros, no como texto, así
que lo que viniera de fuera viajaría como valor y no como código.
`$queryRawUnsafe` no se usa en ninguna parte.

### Consultas: N+1 e índices

Medido el 24 de diciembre de 2026 contra la misma base. Las consultas se
contaron en el driver, envolviendo `pg.Client.prototype.query`: ahí pasa todo
el SQL que Prisma manda, venga de donde venga.

| Qué se midió | Resultado |
|---|---|
| `GET /productos?limit=10` — consultas lanzadas | **3**, con los 6 productos de la base |
| La misma lista pidiendo la categoría producto por producto | **8**, o sea `2 + N` |
| Mismo listado con y sin índice, con 6 productos | `Seq Scan` las dos veces: 0,042 ms frente a 0,043 ms |
| Mismo listado con y sin índice, con 100.007 productos | `Index Scan` 0,042 ms frente a `Seq Scan` 12,280 ms: **292 veces** |

Las tres consultas del listado son siempre las mismas, se pidan 10 productos
o 100: una por la página de productos, una por las categorías de esa página
con `IN (...)`, y el `count` del `meta`.

```sql
SELECT "Producto"."id", "Producto"."codigo", ... FROM "public"."Producto" ...
SELECT "Categoria"."id", "Categoria"."nombre" FROM "public"."Categoria" WHERE "Categoria"."id" IN ($1,$2,$3,$4,$5,$6)
SELECT COUNT(*) AS "_count$_all" FROM (SELECT "Producto"."id" FROM "public"."Producto" WHERE 1=1 OFFSET $1) AS "sub"
```

Sin el `include`, la segunda se convierte en una consulta por producto: con 6
productos son 8 viajes en lugar de 3, y con 100 serían 102. Eso es el N+1.

Para el índice se insertaron 100.000 productos de relleno en una categoría de
laboratorio y se midió la consulta de una categoría que solo tiene 2. El plan
se forzó con `SET LOCAL enable_indexscan`, `enable_bitmapscan` y
`enable_indexonlyscan` en `off`, que es lo que haría Postgres si el índice no
existiera, sin tocar el esquema. El relleno se borró al terminar.

```
CON índice:  Index Scan using "Producto_categoriaId_idx"   3 páginas leídas
SIN índice:  Seq Scan on "Producto"                    1.429 páginas leídas,
                                                     100.005 filas descartadas
```

Con los 6 productos de verdad el planificador ni se molesta en abrir el
índice: la tabla cabe en unas pocas páginas y recorrerla entera sale más
barato. El índice no se nota hasta que hay datos; a partir de ahí es la
diferencia entre leer 3 páginas y leer 1.429.

> Una trampa que costó encontrar: las primeras medidas salieron
> contradictorias porque se hicieron por el pooler de Supabase en modo
> transacción (puerto 6543), donde un `SET` se queda pegado a la conexión del
> servidor y la hereda el siguiente que la use. Las mediciones buenas van por
> la conexión directa (puerto 5432) y con `SET LOCAL` dentro de una
> transacción, que muere con ella.

## Pruebas

```bash
npm test          # 31 unitarias
npm run test:e2e  # 25 e2e
```

Las unitarias comprueban reglas, no que algo esté definido: que una salida
mayor al stock no registre nada, que la condición `gte` esté en la escritura,
que el hash nunca salga en una respuesta, que el registro no pueda elegir el
rol, que el login dé el mismo mensaje en los dos fallos y que la API se niegue
a arrancar con un `JWT_SECRET` corto.

Las e2e levantan la aplicación completa —los mismos pipes, guards, filtros y
rutas que en producción, a través de `configurarApp`— y solo sustituyen
`PrismaService` por un doble en memoria (`test/doble-prisma.ts`). Así
comprueban los contratos HTTP y las reglas sin depender de credenciales, y el
CI puede correrlas sin base de datos. Para correrlas contra Supabase basta con
no sustituir ese proveedor y apuntar `DATABASE_URL` a una base de pruebas.

## Despliegue

`render.yaml` describe el servicio, así que se puede volver a crear igual sin
tocar el panel:

- **Build:** `npm ci --include=dev && npx prisma migrate deploy && npm run build`.
  El `migrate deploy` aplica las migraciones pendientes antes de compilar,
  así que un merge a `main` deja la base al día sin ejecutar nada a mano.
  El `--include=dev` hace falta porque con `NODE_ENV=production` npm se
  salta las dependencias de desarrollo, y tanto el CLI de Prisma como el de
  Nest viven ahí: sin ellas la compilación se cae.
- **Migraciones por la conexión directa:** `migrate` usa `DIRECT_URL`, no
  `DATABASE_URL`. El pooler en modo transacción (puerto 6543) no mantiene el
  bloqueo de sesión que las migraciones necesitan y el despliegue se queda
  colgado sin dar ningún error.
- **Start:** `npm run start:prod`
- **Health check:** `/health`
- **Despliegue:** lo lanza el CI cuando las pruebas pasan (ver abajo).
- **Variables:** solo en el panel de Render (`sync: false`), nunca en el
  repositorio.

### Quién dispara el despliegue

Lo dispara **el CI, y solo si las pruebas pasaron**. El job `desplegar` de
`.github/workflows/ci.yml` corre después de `verificar`, únicamente en
`push` a `main`, y llama al *deploy hook* del servicio con la URL guardada
en el secreto `RENDER_DEPLOY_HOOK`.

El motivo es doble. El práctico: el repositorio se borró y se volvió a crear
a mitad del proyecto, y desde entonces el aviso de GitHub a Render no llega
—el blueprint nunca ha sincronizado y ningún merge generaba despliegue—, así
que había que lanzarlo a mano desde el panel.

El bueno: el automático de Render despliega **cualquier** commit que entre en
`main`, aunque rompa las pruebas. Pasando por el CI, un `main` roto no llega
a producción.

El único dato sensible es la URL del hook, que lleva una clave dentro. Vive
en los secretos del repositorio en GitHub y el workflow nunca la imprime:
solo muestra el código de respuesta.

El `LoggingInterceptor` deja una línea por petición con el método, la ruta, el
código y los milisegundos: en Render los logs son lo único que se ve cuando
algo va lento.

> En el plan gratuito de Render la primera petición después de un rato de
> inactividad tarda cerca de un minuto, porque el servicio estaba dormido.

Variables que el servicio necesita en el panel: `DATABASE_URL`, `DIRECT_URL`,
`JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGIN`, `NODE_VERSION`, `NODE_ENV`,
`SWAGGER_ENABLED`, `ADMIN_EMAIL` y `ADMIN_PASSWORD`. Las tres primeras y las
dos ultimas son secretas y por eso en `render.yaml`
van con `sync: false`: el archivo dice que existen, nunca cuánto valen. Las
demás sí llevan su valor en `render.yaml`, así que el servicio se puede volver
a crear desde cero sin tocar el panel. `NODE_ENV=production` cierra `/docs` y
`SWAGGER_ENABLED=true` la vuelve a abrir.

## Integración con Aplicaciones Móviles

La app Flutter de inventarios consume esta API: inicia sesión en
`/auth/login`, guarda el token y lo manda en cada petición. `CORS_ORIGIN` debe
incluir el origen desde el que se sirva la app en web.

## Historial

Una rama y un Pull Request por tarea:

| Rama | Qué añadió |
|---|---|
| `tarea-01-entorno` | Proyecto NestJS, `/health`, Swagger |
| `tarea-02-prisma` | Prisma, Supabase, `Categoria` y `Producto` |
| `tarea-03-categorias` | CRUD de categorías y filtro de errores de Prisma |
| `tarea-04-productos` | CRUD de productos, paginación y filtros |
| `tarea-05-movimientos` | Tabla transaccional |
| `tarea-06-auth` | JWT, hash, guards globales y roles |
| `tarea-07-seguridad` | Cabeceras, CORS, throttling, RLS |
| `tarea-08-config-pruebas` | Validación de entorno y las pruebas |
| `tarea-09-deploy` | Render, CI, logs y colección Bruno |
| `fix-migraciones-pooler` | Migraciones por la conexión directa |
| `readme-despliegue` | URL del servicio y notas del despliegue |
