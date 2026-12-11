-- AlterTable
-- La app movil muestra la unidad junto al stock y la ubicacion en la ficha.
ALTER TABLE "Producto" ADD COLUMN     "unidad" TEXT NOT NULL DEFAULT 'u',
ADD COLUMN     "ubicacion" TEXT;
