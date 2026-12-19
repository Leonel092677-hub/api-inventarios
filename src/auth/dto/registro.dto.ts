import { IsEmail, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

// Aqui NO hay campo "rol": si lo hubiera, cualquiera podria registrarse
// como ADMIN. El rol lo pone la base (BODEGUERO por defecto) y solo un
// ADMIN puede cambiarlo.
export class RegistroDto {
  @ApiProperty({ example: 'bodega@aitec.edu.ec' })
  @IsEmail()
  @MaxLength(120)
  email: string;

  @ApiProperty({ example: 'Ana Bodega' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nombre: string;

  @ApiProperty({ example: 'una-clave-larga', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;
}
