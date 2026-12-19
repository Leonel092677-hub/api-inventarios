import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configurarApp } from './configurar-app.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  configurarApp(app);

  // La proteccion CSRF se queda fuera de configurarApp: en las pruebas
  // e2e obligaria a pedir un token en cada peticion sin aportar nada,
  // porque alli no hay navegador ni cookies.
  app.enableCsrfProtection();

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

  // La documentacion solo se publica fuera de produccion. En el servidor
  // expondria la forma completa de la API a cualquiera que la pida, asi que
  // se abre unicamente poniendo SWAGGER_ENABLED en true de forma deliberada.
  const docsVisibles =
    process.env["NODE_ENV"] !== "production" ||
    process.env["SWAGGER_ENABLED"] === "true";

  if (docsVisibles) {
    SwaggerModule.setup("docs", app, () =>
      SwaggerModule.createDocument(app, config),
    );
  }

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
