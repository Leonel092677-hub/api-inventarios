import { validarEntorno } from './env.validation.js';

// Lo minimo para que la configuracion sea valida.
const BASE = {
  DATABASE_URL: 'postgresql://usuario:clave@host:6543/postgres',
  JWT_SECRET: 'x'.repeat(40),
};

function arranca(extra: Record<string, unknown>) {
  try {
    validarEntorno({ ...BASE, ...extra });
    return true;
  } catch {
    return false;
  }
}

describe('validarEntorno', () => {
  it('arranca sin las variables del administrador', () => {
    expect(arranca({})).toBe(true);
  });

  // Render y los .env guardan "" cuando la casilla se deja en blanco.
  // Si eso se tomara como un valor, la API no levantaria y el servicio
  // quedaria en bucle de reinicio por una casilla vacia.
  it('una casilla vacia es lo mismo que no ponerla', () => {
    expect(arranca({ ADMIN_EMAIL: '', ADMIN_PASSWORD: '' })).toBe(true);
    expect(arranca({ ADMIN_EMAIL: '' })).toBe(true);
    expect(arranca({ ADMIN_PASSWORD: '' })).toBe(true);
    expect(arranca({ ADMIN_NOMBRE: '' })).toBe(true);
  });

  it('con las dos puestas y correctas, arranca', () => {
    expect(
      arranca({
        ADMIN_EMAIL: 'superadmin@aitec.edu.ec',
        ADMIN_PASSWORD: 'una-clave-larga-de-verdad',
      }),
    ).toBe(true);
  });

  it('no arranca con un correo que no es correo', () => {
    expect(arranca({ ADMIN_EMAIL: 'superadmin' })).toBe(false);
  });

  it('no arranca con una clave de administrador corta', () => {
    expect(arranca({ ADMIN_PASSWORD: 'corta' })).toBe(false);
  });

  it('no arranca sin DATABASE_URL', () => {
    expect(() => validarEntorno({ JWT_SECRET: 'x'.repeat(40) })).toThrow();
  });

  it('no arranca con un JWT_SECRET corto', () => {
    expect(() =>
      validarEntorno({ ...BASE, JWT_SECRET: 'corto' }),
    ).toThrow(/32 caracteres/);
  });
});
