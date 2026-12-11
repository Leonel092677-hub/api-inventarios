import { SetMetadata } from '@nestjs/common';

export const ES_PUBLICO = 'esPublico';

// Marca las rutas que se pueden usar sin token. Todo lo demas queda
// protegido por omision, que es lo seguro: si alguien olvida el
// decorador, la ruta queda cerrada en lugar de abierta.
export const Publico = () => SetMetadata(ES_PUBLICO, true);
