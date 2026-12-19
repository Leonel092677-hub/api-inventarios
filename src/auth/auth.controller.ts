import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service.js';
import { RegistroDto } from './dto/registro.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { Publico } from './decoradores/publico.decorator.js';
import { UsuarioActual } from './decoradores/usuario-actual.decorator.js';
import type { UsuarioToken } from './decoradores/usuario-actual.decorator.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Publico()
  @Post('registro')
  @ApiOperation({ summary: 'Crea una cuenta con rol BODEGUERO' })
  @ApiConflictResponse({ description: 'Ese correo ya esta registrado' })
  registro(@Body() dto: RegistroDto) {
    return this.authService.registro(dto);
  }

  @Publico()
  // Limite estricto: 5 intentos por minuto, para que probar claves a
  // ciegas no sea practico.
  @Throttle({ general: { ttl: 60_000, limit: 5 } })
  @Post('login')
  // 200 y no 201: iniciar sesion no crea nada.
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Devuelve el token de acceso' })
  @ApiUnauthorizedResponse({ description: 'Credenciales invalidas' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Get('perfil')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Datos de la cuenta del token' })
  perfil(@UsuarioActual() usuario: UsuarioToken) {
    return this.authService.perfil(usuario.sub);
  }
}
