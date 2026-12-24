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
| `npm test` | 19 pruebas unitarias |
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
que nadie puede darse de alta como `ADMIN`. El primer `ADMIN` se marca en la
base. El rol que vale es el que firmó la API dentro del token; si alguien lo
edita, `verifyAsync` falla y la respuesta es `401`.

`401` es «no sé quién eres»; `403`, «sé quién eres y tu rol no alcanza».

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

_(Pendiente: necesita una base PostgreSQL real. Instrucciones para repetirlo.)_

En `movimientos.service.ts`, después de `tx.movimiento.create(...)` y antes de
terminar la transacción, se añade temporalmente `throw new Error('boom');`. Se
lanza una `ENTRADA` y se comprueba que la API responde `500`, que el stock del
producto **no cambió** y que el movimiento **no se guardó**. Luego se quita el
`throw`.

| Qué se midió | Resultado |
|---|---|
| Respuesta de la API | _pendiente_ |
| Stock antes / después | _pendiente_ |
| Movimientos antes / después | _pendiente_ |

### Prueba de concurrencia

_(Pendiente: necesita una base PostgreSQL real.)_

Con un producto en stock 10 se envían a la vez seis salidas de 5 unidades:

```bash
node -e "const b=JSON.stringify({productoId:1,tipo:'SALIDA',cantidad:5});Promise.all(Array.from({length:6},()=>fetch('http://localhost:3000/movimientos',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+process.env.TOKEN},body:b}).then(r=>r.status))).then(s=>console.log(s.sort().join(', ')))"
```

Lo esperado es `201, 201, 409, 409, 409, 409`: solo dos caben en el stock.

| Qué se midió | Resultado |
|---|---|
| Códigos devueltos | _pendiente_ |
| Stock final | _pendiente_ |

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

_(Mediciones pendientes de una base real.)_ El listado de productos trae la
categoría con `include` en una sola consulta en lugar de pedirla producto por
producto, y la lista y el `count` se piden juntos dentro de `$transaction`
para que el `meta` no quede desfasado.

| Qué se midió | Resultado |
|---|---|
| `GET /productos?limit=10` — consultas lanzadas | _pendiente_ |
| Mismo listado con y sin `@@index([categoriaId])` | _pendiente_ |

## Pruebas

```bash
npm test          # 19 unitarias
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
- **Auto deploy:** activo. Un merge a `main` dispara el despliegue.
- **Variables:** solo en el panel de Render (`sync: false`), nunca en el
  repositorio.

El `LoggingInterceptor` deja una línea por petición con el método, la ruta, el
código y los milisegundos: en Render los logs son lo único que se ve cuando
algo va lento.

> En el plan gratuito de Render la primera petición después de un rato de
> inactividad tarda cerca de un minuto, porque el servicio estaba dormido.

Variables que el servicio necesita en el panel: `DATABASE_URL`, `DIRECT_URL`,
`JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGIN`, `NODE_VERSION`, `NODE_ENV` y
`SWAGGER_ENABLED`. Las tres primeras son secretas y por eso en `render.yaml`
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
