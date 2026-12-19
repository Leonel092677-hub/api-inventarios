import { SetMetadata } from '@nestjs/common';
import { RolUsuario } from '../../generated/prisma/client.js';

export const ROLES = 'roles';

export const Roles = (...roles: RolUsuario[]) => SetMetadata(ROLES, roles);
