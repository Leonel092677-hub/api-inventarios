import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Las migraciones van por la conexion directa, no por el pooler.
    //
    // DATABASE_URL apunta al pooler en modo transaccion (puerto 6543), que
    // reparte cada consulta por una conexion distinta. A la API le viene
    // bien, pero migrate necesita un bloqueo que dura toda la sesion y en
    // ese modo no existe: el despliegue se queda colgado sin dar error.
    //
    // DIRECT_URL es la conexion en modo sesion (puerto 5432). Si no esta
    // definida, en local se cae a DATABASE_URL, que suele ser directa.
    url: process.env["DIRECT_URL"] ?? process.env["DATABASE_URL"],
  },
});
