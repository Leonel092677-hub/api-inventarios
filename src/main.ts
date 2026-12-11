import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NestExpressApplication } from '@nestjs/platform-express';
import compression from 'compression';
import { AppModule } from './app.module.js';
import { PrismaExceptionFilter } from './common/filtros/prisma-exception.filter.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.enableShutdownHooks();

  // Render pone un proxy delante. Sin esto, el limite de peticiones veria
  // la IP del proxy para todo el mundo y bloquearia a todos a la vez.
  app.set('trust proxy', 1);

  // Las mismas cabeceras que helmet 8: CSP, nosniff, sin X-Powered-By.
  app.useSecurityHeaders();

  // La API se consume con Bearer token, no con cookies, asi que CSRF
  // apenas aplica; se deja activo igual por las rutas que usan formulario.
  app.enableCsrfProtection();

  app.use(compression());

  // Solo los origenes declarados. Un "*" dejaria que cualquier pagina
  // hablara con la API desde el navegador de un usuario con sesion.
  const origenes = (process.env.CORS_ORIGIN ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.enableCors({
    origin: origenes.length > 0 ? origenes : false,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false,
  });

  // whitelist descarta lo que el DTO no declara y forbidNonWhitelisted
  // devuelve 400 si llega algo de mas, en lugar de ignorarlo en silencio.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new PrismaExceptionFilter());

  const config = new DocumentBuilder()
    .setTitle('API de Gestion de Inventarios')
    .setDescription(
      'Examen final del curso de Frameworks. Maestras de categorias y ' +
        'productos, movimientos de inventario transaccionales y acceso por roles.',
    )
    .setVersion('1.0')
    // Añade el boton Authorize en /docs para pegar el token del login.
    .addBearerAuth()
    .build();

  SwaggerModule.setup('docs', app, () =>
    SwaggerModule.createDocument(app, config),
  );

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
