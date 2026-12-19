import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { Request, Response } from 'express';

/**
 * Deja una linea por peticion con el metodo, la ruta, el codigo y los
 * milisegundos que tardo. En Render los logs son lo unico que se ve
 * cuando algo va lento o falla, asi que conviene que digan el tiempo.
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const inicio = Date.now();

    return next.handle().pipe(
      tap({
        next: () => {
          const response = http.getResponse<Response>();
          this.logger.log(
            `${request.method} ${request.url} ${response.statusCode} ${Date.now() - inicio}ms`,
          );
        },
        error: (error: { status?: number }) => {
          // Los errores tambien se registran con su tiempo: un 500 lento
          // y un 500 rapido no tienen la misma causa.
          this.logger.warn(
            `${request.method} ${request.url} ${error.status ?? 500} ${Date.now() - inicio}ms`,
          );
        },
      }),
    );
  }
}
