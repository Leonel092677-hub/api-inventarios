import { plainToInstance } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
  validateSync,
} from 'class-validator';

// Si falta una variable o es demasiado corta, la API no arranca y el
// mensaje dice cual es. Es preferible a descubrirlo en la primera
// peticion de un usuario, con la base ya en produccion.
export class VariablesEntorno {
  @IsString()
  @IsNotEmpty()
  DATABASE_URL: string;

  @IsOptional()
  @IsString()
  DIRECT_URL?: string;

  // Un secreto corto se adivina: 32 caracteres es el minimo razonable.
  @IsString()
  @MinLength(32, {
    message:
      'JWT_SECRET debe tener al menos 32 caracteres. Genera uno con: openssl rand -base64 48',
  })
  JWT_SECRET: string;

  @IsOptional()
  @IsString()
  JWT_EXPIRES_IN?: string;

  @IsOptional()
  @IsString()
  CORS_ORIGIN?: string;

  @IsOptional()
  @IsString()
  PORT?: string;

  // Con que cuenta arranca el administrador. Si faltan, la API
  // arranca igual y simplemente no crea ninguno.
  @IsOptional()
  @IsEmail({}, { message: 'ADMIN_EMAIL debe ser un correo valido.' })
  ADMIN_EMAIL?: string;

  @IsOptional()
  @IsString()
  @MinLength(12, {
    message:
      'ADMIN_PASSWORD debe tener al menos 12 caracteres: es la cuenta con mas permisos.',
  })
  ADMIN_PASSWORD?: string;

  @IsOptional()
  @IsString()
  ADMIN_NOMBRE?: string;
}

export function validarEntorno(config: Record<string, unknown>) {
  // Una casilla en blanco en el panel de Render, o una linea del .env
  // sin valor, llegan como cadena vacia. Eso es "no la puse", no un
  // valor: si se validara, ADMIN_PASSWORD="" dejaria el servicio en
  // bucle de reinicio por una casilla que alguien abrio y no lleno.
  const puestas = Object.fromEntries(
    Object.entries(config).filter(([, valor]) => valor !== ''),
  );

  const variables = plainToInstance(VariablesEntorno, puestas, {
    enableImplicitConversion: true,
  });

  const errores = validateSync(variables, { skipMissingProperties: false });

  if (errores.length > 0) {
    const detalle = errores
      .map((e) => Object.values(e.constraints ?? {}).join(', '))
      .join('\n  - ');
    throw new Error(`Configuracion invalida:\n  - ${detalle}`);
  }

  return variables;
}
