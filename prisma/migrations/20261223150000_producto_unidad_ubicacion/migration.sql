-- AlterTable
-- Dos columnas aditivas: la unidad trae valor por defecto para las filas
-- que ya existen y la ubicacion admite nulo. No se borra ni se reescribe nada.
ALTER TABLE "Producto" ADD COLUMN     "ubicacion" TEXT,
ADD COLUMN     "unidad" TEXT NOT NULL DEFAULT 'u';
