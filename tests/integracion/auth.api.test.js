// Integración de sesión (Fase 1): login, renovación con rotación, cierre, /yo y gestión de usuarios.
jest.mock('../../src/repositories/usuarios.repository', () => require('../helpers/bd-usuarios').usuariosRepo);
jest.mock('../../src/repositories/sesiones.repository', () => require('../helpers/bd-usuarios').sesionesRepo);

const { request, app, esperarError, esperarValidacion } = require('../helpers/api');
const bd = require('../helpers/bd-usuarios');
const { conRol } = require('../helpers/sesion');

const { PASSWORD_DE_PRUEBA } = bd;
const login = (email, password = PASSWORD_DE_PRUEBA) => request(app).post('/api/auth/login').send({ email, password });

/** Valor de la cookie de renovación en un Set-Cookie: "kodo_renovacion=valor" */
const cookieDe = (res) => (res.headers['set-cookie'] || []).find((c) => c.startsWith('kodo_renovacion='))?.split(';')[0];

beforeEach(() => bd.reiniciar());

describe('POST /api/auth/login', () => {
  test('200 · devuelve accessToken, usuario y cookie de renovación segura', async () => {
    const res = await login('admin@kodo.pe');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      accessToken: expect.any(String),
      expiraEn: 900,
      usuario: { id: 1, nombre: 'Ana Admin', email: 'admin@kodo.pe', rol: 'admin', sede_id: null, activo: true },
    });
    const cookie = res.headers['set-cookie'].find((c) => c.startsWith('kodo_renovacion='));
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).toMatch(/Path=\/api\/auth/);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  test('el email se normaliza (mayúsculas y espacios)', async () => {
    expect((await login('  ADMIN@Kodo.pe ')).status).toBe(200);
  });

  test('la respuesta nunca trae la contraseña ni su hash', async () => {
    const texto = JSON.stringify((await login('admin@kodo.pe')).body);
    expect(texto).not.toContain(PASSWORD_DE_PRUEBA);
    expect(texto).not.toContain('password');
    expect(texto).not.toContain('$2');
  });

  test.each([
    ['contraseña equivocada', 'admin@kodo.pe', 'OtraClave2026'],
    ['email que no existe', 'nadie@kodo.pe', PASSWORD_DE_PRUEBA],
    ['usuario dado de baja', 'baja@kodo.pe', PASSWORD_DE_PRUEBA],
  ])('401 · %s, con el mismo mensaje (no revela cuál falló)', async (_caso, email, password) => {
    const res = await login(email, password);
    esperarError(res, 401, 'NO_AUTENTICADO');
    expect(res.body.mensaje).toBe('Email o contraseña incorrectos');
    expect(cookieDe(res)).toBeUndefined();
  });

  test.each([
    ['sin email', { password: 'x' }, 'email'],
    ['email mal formado', { email: 'admin@', password: 'x' }, 'email'],
    ['sin contraseña', { email: 'admin@kodo.pe' }, 'password'],
    ['contraseña que no es texto', { email: 'admin@kodo.pe', password: 123456 }, 'password'],
  ])('400 · %s', async (_caso, cuerpo, campo) => {
    const campos = esperarValidacion(await request(app).post('/api/auth/login').send(cuerpo));
    expect(campos).toContain(campo);
  });
});

describe('token de acceso', () => {
  test('GET /api/auth/yo con el token del login', async () => {
    const { body } = await login('tecnico@kodo.pe');
    const res = await request(app).get('/api/auth/yo').set('Authorization', `Bearer ${body.accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: 2, nombre: 'Tomás Técnico', rol: 'tecnico', sede_id: 1 });
  });

  test('el token del login abre lo que su rol permite y nada más', async () => {
    const { body } = await login('tecnico@kodo.pe');
    const auth = { Authorization: `Bearer ${body.accessToken}` };

    expect([401, 403]).not.toContain((await request(app).get('/api/reservas').set(auth)).status);
    esperarError(await request(app).post('/api/sedes').set(auth).send({}), 403, 'SIN_PERMISO');
  });

  test('401 · /yo sin token', async () => {
    esperarError(await request(app).get('/api/auth/yo'), 401, 'NO_AUTENTICADO');
  });
});

describe('POST /api/auth/renovar · rotación', () => {
  test('con la cookie entrega un token nuevo y rota la cookie', async () => {
    const cookie = cookieDe(await login('admin@kodo.pe'));
    const res = await request(app).post('/api/auth/renovar').set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(cookieDe(res)).toBeDefined();
    expect(cookieDe(res)).not.toBe(cookie);
  });

  test('401 · sin cookie', async () => {
    esperarError(await request(app).post('/api/auth/renovar'), 401, 'NO_AUTENTICADO');
  });

  test('401 · cookie inventada', async () => {
    esperarError(await request(app).post('/api/auth/renovar').set('Cookie', 'kodo_renovacion=inventada'), 401, 'NO_AUTENTICADO');
  });

  test('reusar una cookie ya rotada cierra TODA la sesión (posible robo)', async () => {
    const vieja = cookieDe(await login('admin@kodo.pe'));
    const nueva = cookieDe(await request(app).post('/api/auth/renovar').set('Cookie', vieja));

    esperarError(await request(app).post('/api/auth/renovar').set('Cookie', vieja), 401, 'NO_AUTENTICADO');
    // La cookie legítima también quedó revocada: el atacante y la víctima deben volver a iniciar sesión
    esperarError(await request(app).post('/api/auth/renovar').set('Cookie', nueva), 401, 'NO_AUTENTICADO');
  });

  test('en la base solo queda el hash del token, nunca el token', async () => {
    const cookie = cookieDe(await login('admin@kodo.pe'));
    const valor = decodeURIComponent(cookie.split('=')[1]);

    expect(bd.sesiones()[0].token_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(bd.sesiones())).not.toContain(valor);
  });

  test('401 · usuario dado de baja después de iniciar sesión', async () => {
    const cookie = cookieDe(await login('tecnico@kodo.pe'));
    bd.usuarios()[1].activo = false;

    esperarError(await request(app).post('/api/auth/renovar').set('Cookie', cookie), 401, 'NO_AUTENTICADO');
  });
});

describe('POST /api/auth/salir', () => {
  test('204 · borra la cookie y la sesión ya no se puede renovar', async () => {
    const cookie = cookieDe(await login('admin@kodo.pe'));
    const res = await request(app).post('/api/auth/salir').set('Cookie', cookie);

    expect(res.status).toBe(204);
    expect(res.headers['set-cookie'].join(';')).toMatch(/kodo_renovacion=;/);
    esperarError(await request(app).post('/api/auth/renovar').set('Cookie', cookie), 401, 'NO_AUTENTICADO');
  });

  test('204 · sin cookie también responde bien (salir es idempotente)', async () => {
    expect((await request(app).post('/api/auth/salir')).status).toBe(204);
  });
});

describe('/api/usuarios (solo admin)', () => {
  const nuevo = { nombre: 'Carla Almacén', email: 'carla@kodo.pe', password: 'AlmacenSeguro2026', rol: 'almacen', sede_id: 2 };

  test('201 · crea el usuario y no devuelve la contraseña', async () => {
    const res = await request(app).post('/api/usuarios').set(conRol('admin')).send(nuevo);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: 4, nombre: 'Carla Almacén', email: 'carla@kodo.pe', rol: 'almacen', sede_id: 2, activo: true });
    expect(bd.usuarios()[3].password_hash).toMatch(/^\$2[aby]\$/);
    expect(bd.usuarios()[3].password_hash).not.toContain(nuevo.password);
  });

  test('el usuario creado puede iniciar sesión', async () => {
    await request(app).post('/api/usuarios').set(conRol('admin')).send(nuevo);
    expect((await login('carla@kodo.pe', nuevo.password)).status).toBe(200);
  });

  test('409 · email repetido', async () => {
    const res = await request(app).post('/api/usuarios').set(conRol('admin')).send({ ...nuevo, email: 'admin@kodo.pe' });
    esperarError(res, 409, 'CONFLICTO');
  });

  test.each([
    ['contraseña corta', { password: 'Corta1' }, 'password'],
    ['contraseña sin números', { password: 'SoloLetrasLargas' }, 'password'],
    ['rol inexistente', { rol: 'superusuario' }, 'rol'],
    ['nombre con etiquetas', { nombre: '<script>' }, 'nombre'],
  ])('400 · %s', async (_caso, cambio, campo) => {
    const campos = esperarValidacion(await request(app).post('/api/usuarios').set(conRol('admin')).send({ ...nuevo, ...cambio }));
    expect(campos).toContain(campo);
  });

  test.each([
    ['activo', { activo: false }],
    ['password_hash', { password_hash: 'x' }],
    ['id', { id: 99 }],
  ])('400 · rechaza el campo no permitido %s', async (campo, extra) => {
    const res = await request(app).post('/api/usuarios').set(conRol('admin')).send({ ...nuevo, ...extra });
    expect(esperarValidacion(res)).toContain(campo);
  });

  test('GET · lista sin hashes y con total en cabecera', async () => {
    const res = await request(app).get('/api/usuarios').set(conRol('admin'));

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.headers['x-total-count']).toBe('2');
    expect(JSON.stringify(res.body)).not.toContain('password');
  });

  test('DELETE · da de baja y revoca sus sesiones', async () => {
    const cookie = cookieDe(await login('tecnico@kodo.pe'));
    const res = await request(app).delete('/api/usuarios/2').set(conRol('admin'));

    expect(res.status).toBe(204);
    esperarError(await request(app).post('/api/auth/renovar').set('Cookie', cookie), 401, 'NO_AUTENTICADO');
  });

  test('409 · un admin no puede darse de baja a sí mismo', async () => {
    esperarError(await request(app).delete('/api/usuarios/1').set(conRol('admin')), 409, 'CONFLICTO');
  });

  test('404 · usuario inexistente', async () => {
    esperarError(await request(app).delete('/api/usuarios/99').set(conRol('admin')), 404, 'NO_ENCONTRADO');
  });
});

describe('429 · límite de intentos de login', () => {
  test('tras 5 intentos fallidos se bloquea, incluso con la contraseña correcta', async () => {
    // El límite se lee al cargar la app: se carga una copia aparte con el límite real de producción
    process.env.LIMITE_LOGIN = '5';
    let appLimitada;
    jest.isolateModules(() => {
      appLimitada = require('../../src/app');
    });
    process.env.LIMITE_LOGIN = '1000';

    for (let i = 0; i < 5; i += 1) {
      const res = await request(appLimitada).post('/api/auth/login').send({ email: 'admin@kodo.pe', password: 'Equivocada2026' });
      expect(res.status).toBe(401);
    }
    const bloqueado = await request(appLimitada).post('/api/auth/login').send({ email: 'admin@kodo.pe', password: PASSWORD_DE_PRUEBA });

    esperarError(bloqueado, 429, 'DEMASIADAS_PETICIONES');
  });
});
