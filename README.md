# api-inventarios

API RESTful de gestion de inventarios construida con **NestJS**, **Prisma** y
**PostgreSQL (Supabase)**. Es el proyecto del examen final del curso de
Frameworks del Instituto Superior Tecnologico Almirante Illingworth (AITEC) y
es la API que consume la app movil de inventarios del curso de Aplicaciones
Moviles.

## Equipo

| Integrante | GitHub |
|---|---|
| Leonel Alejandro Zambrano Uriña | @Leonel092677-hub |
| Edwin Ismael Garcia Garcia | @Ismael-AITEC |
| Nallely Johanna Zurita Mosquera | @Nallely-AITEC |

## Como ejecutarlo

```bash
npm install
cp .env.example .env     # y completa DATABASE_URL y DIRECT_URL
npx prisma migrate deploy
npm run start:dev
```

La API queda en `http://localhost:3000`. La documentacion interactiva, en
`http://localhost:3000/docs`.

## Endpoints

| Metodo | Ruta | Que hace |
|---|---|---|
| GET | `/health` | Comprueba que la API responde |

## Estado del proyecto

Se construye tarea por tarea, una rama y un Pull Request por cada una.
