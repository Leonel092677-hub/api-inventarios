import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { Prisma } from '../../generated/prisma/client.js';

// Traduce los errores conocidos de Prisma a codigos HTTP con sentido.
// Sin esto, un nombre repetido saldria como 500 y el cliente no sabria
// que el problema es suyo y no del servidor.
const ERRORES: Record<string, { status: number; message: string }> = {
  P2002: {
    status: HttpStatus.CONFLICT,
    message: 'Ya existe un registro con ese valor unico',
  },
  P2003: {
    status: HttpStatus.CONFLICT,
    message:
      'Operacion no permitida: hay registros relacionados o la referencia no existe',
  },
  P2025: {
    status: HttpStatus.NOT_FOUND,
    message: 'Registro no encontrado',
  },
};

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const error = ERRORES[exception.code];

    if (!error) {
      // Se registra el codigo, pero al cliente no se le cuenta nada de la base.
      this.logger.error(`Prisma ${exception.code}`);
      response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'Error de base de datos',
      });
      return;
    }

    response.status(error.status).json({
      statusCode: error.status,
      message: error.message,
    });
  }
}
