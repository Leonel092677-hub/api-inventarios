import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { validarEntorno } from './config/env.validation.js';
import { APP_GUARD } from '@nestjs/core';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CategoriasModule } from './categorias/categorias.module.js';
import { ProductosModule } from './productos/productos.module.js';
import { MovimientosModule } from './movimientos/movimientos.module.js';
import { HealthController } from './health/health.controller.js';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard.js';
import { RolesGuard } from './auth/guards/roles.guard.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validarEntorno }),
    // 100 peticiones por minuto por IP. El login tiene su propio limite,
    // mas estricto, declarado en su controlador.
    ThrottlerModule.forRoot([{ name: 'general', ttl: 60_000, limit: 100 }]),
    PrismaModule,
    AuthModule,
    CategoriasModule,
    ProductosModule,
    MovimientosModule,
  ],
  controllers: [HealthController],
  providers: [
    // El orden importa: primero se frena el exceso de peticiones, luego
    // se averigua quien eres (JwtAuthGuard) y despues si tu rol alcanza.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
