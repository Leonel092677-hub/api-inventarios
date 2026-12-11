import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'bodega@aitec.edu.ec' })
  @IsEmail()
  @MaxLength(120)
  email: string;

  @ApiProperty({ example: 'una-clave-larga' })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;
}
