import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { PrismaExceptionFilter } from './common/filtros/prisma-exception.filter.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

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
