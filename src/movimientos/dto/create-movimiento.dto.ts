import { IsEnum, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TipoMovimiento } from '../../generated/prisma/client.js';

export class CreateMovimientoDto {
  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  productoId: number;

  @ApiProperty({ enum: TipoMovimiento, example: 'ENTRADA' })
  @IsEnum(TipoMovimiento)
  tipo: TipoMovimiento;

  // Cero no es un movimiento y un negativo seria la operacion contraria
  // disfrazada: el tipo es el que decide el signo.
  @ApiProperty({ example: 20, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  cantidad: number;

  @ApiPropertyOptional({ example: 'Compra a proveedor, factura 001-234' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  motivo?: string;
}
