-- Row Level Security.
--
-- La API se conecta con un rol propio y es la unica que debe leer y
-- escribir estas tablas. Supabase expone ademas los roles "anon" y
-- "authenticated" por su API REST publica: si alguien averiguara la
-- clave anonima del proyecto, sin RLS podria leer el inventario entero.
--
-- Al activar RLS sin politicas para esos roles, Postgres los deja fuera:
-- no hay ninguna politica que los autorice, asi que no ven ninguna fila.

ALTER TABLE "Categoria" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Categoria" FORCE ROW LEVEL SECURITY;

ALTER TABLE "Producto" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Producto" FORCE ROW LEVEL SECURITY;

ALTER TABLE "Movimiento" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Movimiento" FORCE ROW LEVEL SECURITY;

ALTER TABLE "Usuario" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Usuario" FORCE ROW LEVEL SECURITY;

-- La tabla de control de Prisma tambien queda cerrada: deja ver el
-- historial completo de cambios del esquema.
ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "_prisma_migrations" FORCE ROW LEVEL SECURITY;

-- Se revoca ademas el acceso directo de los roles publicos de Supabase,
-- por si en el futuro alguien crea una politica permisiva por descuido.
REVOKE ALL ON "Categoria" FROM anon, authenticated;
REVOKE ALL ON "Producto" FROM anon, authenticated;
REVOKE ALL ON "Movimiento" FROM anon, authenticated;
REVOKE ALL ON "Usuario" FROM anon, authenticated;
