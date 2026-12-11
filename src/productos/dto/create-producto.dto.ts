import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// Aqui NO existe "stock" a proposito: el stock es el resultado de los
// movimientos, no un dato que el cliente pueda escribir. Si alguien lo
// envia, forbidNonWhitelisted responde 400.
export class CreateProductoDto {
  @ApiProperty({ example: 'IN-0001', description: 'Dos a cuatro letras, guion y numeros' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  @Matches(/^[A-Z]{2,4}-\d{3,6}$/, {
    message: 'El codigo debe tener el formato AB-0001',
  })
  codigo: string;

  @ApiProperty({ example: 'Rodamiento 6204' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nombre: string;

  @ApiPropertyOptional({ example: 'Rodamiento rigido de bolas, 20x47x14 mm' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  descripcion?: string;

  @ApiProperty({ example: 12.5, description: 'Precio unitario, hasta dos decimales' })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  precio: number;

  @ApiPropertyOptional({ example: 'u', description: 'Unidad de medida' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  unidad?: string;

  @ApiPropertyOptional({ example: 'Bodega A, estante 3' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  ubicacion?: string;

  @ApiPropertyOptional({ example: 5, description: 'Cuando avisar que queda poco' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  stockMinimo?: number;

  @ApiProperty({ example: 2 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  categoriaId: number;
}
