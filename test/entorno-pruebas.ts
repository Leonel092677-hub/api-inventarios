// Las variables se fijan aqui porque ConfigModule las valida cuando se
// importa AppModule, antes de que corra cualquier beforeAll.
// Son valores de pruebas: la base real nunca se toca, porque las pruebas
// e2e sustituyen PrismaService por un doble en memoria.
process.env.DATABASE_URL ??=
  'postgresql://pruebas:pruebas@localhost:5432/pruebas';
process.env.JWT_SECRET ??=
  'secreto-solo-para-pruebas-con-mas-de-32-caracteres';
process.env.JWT_EXPIRES_IN ??= '1h';
process.env.CORS_ORIGIN ??= 'http://localhost:8080';
