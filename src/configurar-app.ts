import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import compression from 'compression';
import { PrismaExceptionFilter } from './common/filtros/prisma-exception.filter.js';
import { LoggingInterceptor } from './common/interceptores/logging.interceptor.js';

/**
 * Todo lo que se le hace a la aplicacion antes de escuchar. Vive aqui y
 * no dentro de bootstrap para que las pruebas e2e levanten exactamente
 * la misma aplicacion que corre en produccion: si una validacion solo
 * existiera en main.ts, las pruebas no la verian.
 */
export function configurarApp(app: NestExpressApplication) {
  app.enableShutdownHooks();

  // Render pone un proxy delante. Sin esto, el limite de peticiones veria
  // la IP del proxy para todo el mundo y bloquearia a todos a la vez.
  app.set('trust proxy', 1);

  // Las mismas cabeceras que helmet 8: CSP, nosniff, sin X-Powered-By.
  app.useSecurityHeaders();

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

  // CORS y esta proteccion son dos barreras distintas. NestJS 12 bloquea
  // por defecto todo POST, PATCH y DELETE que llegue de otro origen, y los
  // origenes que permite CORS no quedan exentos: hay que declararlos aqui
  // tambien. Sin esta linea la app web recibe 403 aunque el CORS este bien.
  app.enableCsrfProtection({ trustedOrigins: origenes });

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

  app.useGlobalInterceptors(new LoggingInterceptor());

  return app;
}
