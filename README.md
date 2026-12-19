# api-inventarios

API RESTful para la gestion de un inventario de bodega, construida con NestJS,
Prisma y PostgreSQL. Expone maestras de categorias y productos, movimientos de
inventario transaccionales y acceso por roles.

Es la API que consume la aplicacion movil de inventarios.

## Requisitos

- Node.js (la version fijada en `.node-version`)
- Una base PostgreSQL accesible
- npm

## Como levantarlo en local

```bash
npm ci
cp .env.example .env    # y completar los valores
npm run start:dev
```

La API queda en `http://localhost:3000`.

## Variables de entorno

Se declaran en `.env.example`. El archivo `.env` con los valores reales nunca
se sube al repositorio.

## Scripts

| Comando | Que hace |
|---|---|
| `npm run start:dev` | Levanta la API con recarga automatica |
| `npm run build` | Compila a `dist/` |
| `npm run lint` | Analiza el codigo |
| `npm test` | Pruebas unitarias |
| `npm run test:e2e` | Pruebas de extremo a extremo |
