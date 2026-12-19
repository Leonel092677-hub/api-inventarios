import { validarEntorno } from './env.validation.js';

const SECRETO_VALIDO = 'a'.repeat(48);

describe('validarEntorno', () => {
  it('acepta una configuracion completa', () => {
    const resultado = validarEntorno({
      DATABASE_URL: 'postgresql://u:p@host:5432/db',
      JWT_SECRET: SECRETO_VALIDO,
    });

    expect(resultado.DATABASE_URL).toBe('postgresql://u:p@host:5432/db');
  });

  it('no deja arrancar sin DATABASE_URL', () => {
    expect(() => validarEntorno({ JWT_SECRET: SECRETO_VALIDO })).toThrow(
      /DATABASE_URL/,
    );
  });

  // Un secreto corto se adivina: la API tiene que negarse a arrancar.
  it('rechaza un JWT_SECRET demasiado corto y lo dice', () => {
    expect(() =>
      validarEntorno({
        DATABASE_URL: 'postgresql://u:p@host:5432/db',
        JWT_SECRET: 'corto',
      }),
    ).toThrow(/al menos 32 caracteres/);
  });
});
