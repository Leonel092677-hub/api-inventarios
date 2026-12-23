-- AlterTable
-- Dos columnas aditivas: la unidad trae valor por defecto para las filas que
-- ya existen y la ubicacion admite nulo. No se borra ni se reescribe nada.
--
-- Van con IF NOT EXISTS porque la base de produccion ya las tenia: las creo
-- la migracion 20261210120000_producto_unidad_ubicacion del proyecto anterior,
-- que sigue registrada en _prisma_migrations aunque su archivo no viajo al
-- repositorio nuevo. Sobre esa base esto no hace nada; sobre una base limpia
-- crea las dos columnas.
ALTER TABLE "Producto" ADD COLUMN IF NOT EXISTS "ubicacion" TEXT,
ADD COLUMN IF NOT EXISTS "unidad" TEXT NOT NULL DEFAULT 'u';
