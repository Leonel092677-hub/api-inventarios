import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

// Global para no repetir el import en cada modulo del dominio.
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
