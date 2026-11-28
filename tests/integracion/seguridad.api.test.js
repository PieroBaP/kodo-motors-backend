// Integración de seguridad (Fase 1): matriz rol × recurso, orden 401 → 403 → 400 → 404 y defensa básica.
// La matriz ESPERADA está escrita aquí a propósito, aparte de src/config/permisos.js:
// si alguien cambia un permiso por error, esta prueba lo detecta.
jest.mock('../../src/repositories/repuestos.repository');
jest.mock('../../src/repositories/catalogo.repository');
jest.mock('../../src/repositories/encuestas.repository');
jest.mock('../../src/repositories/lookups.repository');
jest.mock('../../src/repositories/clientes.repository');
jest.mock('../../src/repositories/vehiculos.repository');
jest.mock('../../src/repositories/historial.repository');
jest.mock('../../src/repositories/usuarios.repository');
jest.mock('../../src/repositories/ordenes.repository');
jest.mock('../../src/repositories/promociones.repository');
jest.mock('../../src/repositories/cotizaciones.repository');
jest.mock('../../src/repositories/pruebas-manejo.repository');
jest.mock('../../src/repositories/recordatorios.repository');
jest.mock('../../src/repositories/orden-repuestos.repository');
jest.mock('../../src/repositories/pagos.repository');

const { request, app, LECTOR, RECEPCION, ADMIN, esperarError, reiniciarDatos } = require('../helpers/api');
const { conRol, tokenDe } = require('../helpers/sesion');

const ROLES = ['admin', 'gerente', 'asesor', 'tecnico', 'almacen'];
const PUBLICO = 'publico';

const ESPERADO = {
  sedes: { leer: PUBLICO, escribir: ['admin'] },
  servicios: { leer: PUBLICO, escribir: ['admin'] },
  catalogo: { leer: PUBLICO, escribir: ['admin', 'gerente', 'asesor'] },
  reservas: { leer: ['admin', 'gerente', 'asesor', 'tecnico'], escribir: ['admin', 'gerente', 'asesor'] },
  repuestos: { leer: ROLES, escribir: ['admin', 'almacen'] },
  encuestas: { leer: ['admin', 'gerente', 'asesor'], escribir: ['admin', 'gerente', 'asesor'] },
  clientes: { leer: ['admin', 'gerente', 'asesor', 'tecnico'], escribir: ['admin', 'gerente', 'asesor'] },
  vehiculos: { leer: ['admin', 'gerente', 'asesor', 'tecnico'], escribir: ['admin', 'gerente', 'asesor'] },
  usuarios: { leer: ['admin'], escribir: ['admin'] },
  // escribir = abrir una orden (POST /api/ordenes); mover el tablero se prueba aparte
  ordenes: { leer: ['admin', 'gerente', 'asesor', 'tecnico'], escribir: ['admin', 'gerente', 'asesor'] },
  // Fase 4
  promociones: { leer: ['admin', 'gerente', 'asesor'], escribir: ['admin', 'gerente'] },
  cotizaciones: { leer: ['admin', 'gerente', 'asesor'], escribir: ['admin', 'gerente', 'asesor'] },
  'pruebas-manejo': { leer: ['admin', 'gerente', 'asesor'], escribir: ['admin', 'gerente', 'asesor'] },
  recordatorios: { leer: ['admin', 'gerente', 'asesor'], escribir: ['admin', 'gerente', 'asesor'] },
};

// Fase 3: permisos dentro de /api/ordenes. [método, ruta, cuerpo, roles permitidos]
const PERMISOS_TALLER = [
  ['PATCH', '/api/ordenes/1', {}, ['admin', 'gerente', 'asesor', 'tecnico']],
  ['POST', '/api/ordenes/1/repuestos', {}, ['admin', 'gerente', 'asesor', 'tecnico']],
  ['PUT', '/api/ordenes/1', {}, ['admin', 'gerente', 'asesor']],
  ['GET', '/api/ordenes/1/pagos', undefined, ['admin', 'gerente', 'asesor']],
  ['POST', '/api/ordenes/1/pagos', {}, ['admin', 'gerente', 'asesor']],
  ['PATCH', '/api/ordenes/1/pagos/1', { estado: 'reembolsado' }, ['admin', 'gerente']],
];

// Escritura de prueba: un POST con cuerpo vacío. Si pasa la seguridad, responde 400 (validación), nunca 401/403.
const leer = (recurso, cabeceras = {}) => request(app).get(`/api/${recurso}`).set(cabeceras);
const escribir = (recurso, cabeceras = {}) => request(app).post(`/api/${recurso}`).set(cabeceras).send({});

beforeEach(() => {
  reiniciarDatos();
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const casos = Object.entries(ESPERADO).flatMap(([recurso, regla]) =>
  ['leer', 'escribir'].flatMap((accion) => ROLES.map((rol) => [recurso, accion, rol, regla[accion]])),
);

describe('matriz de permisos: rol × recurso', () => {
  test.each(casos)('%s · %s · %s', async (recurso, accion, rol, permitidos) => {
    const res = await (accion === 'leer' ? leer : escribir)(recurso, conRol(rol));
    const permitido = permitidos === PUBLICO || permitidos.includes(rol);

    if (permitido) expect([401, 403]).not.toContain(res.status);
    else esperarError(res, 403, 'SIN_PERMISO');
  });

  test.each(Object.entries(ESPERADO))('%s sin token', async (recurso, regla) => {
    const lectura = await leer(recurso);
    if (regla.leer === PUBLICO) expect(lectura.status).toBe(200);
    else esperarError(lectura, 401, 'NO_AUTENTICADO');

    esperarError(await escribir(recurso), 401, 'NO_AUTENTICADO');
  });

  test.each(PERMISOS_TALLER.flatMap(([metodo, ruta, cuerpo, permitidos]) =>
    ROLES.map((rol) => [metodo, ruta, rol, cuerpo, permitidos])))(
    'taller · %s %s · %s',
    async (metodo, ruta, rol, cuerpo, permitidos) => {
      const peticion = request(app)[metodo.toLowerCase()](ruta).set(conRol(rol));
      const res = await (cuerpo === undefined ? peticion : peticion.send(cuerpo));
      if (permitidos.includes(rol)) expect([401, 403]).not.toContain(res.status);
      else esperarError(res, 403, 'SIN_PERMISO');
    },
  );

  test('seguimiento por placa: público, sin token', async () => {
    expect([401, 403]).not.toContain((await request(app).get('/api/ordenes/placa/ABC-123')).status);
  });

  test('GET /api/vehiculos exige sesión', async () => {
    esperarError(await request(app).get('/api/vehiculos'), 401, 'NO_AUTENTICADO');
    esperarError(await request(app).get('/api/vehiculos').set(conRol('almacen')), 403, 'SIN_PERMISO');
  });
});

describe('401 · credenciales falsas o viejas', () => {
  test('la llave x-api-key de la Semana 10 ya no abre nada', async () => {
    const res = await request(app).post('/api/sedes').set({ 'x-api-key': 'kodo-api-key-2026', 'x-rol': 'admin' }).send({});
    esperarError(res, 401, 'NO_AUTENTICADO');
  });

  test('token de técnico + cabecera x-rol: admin → 403, el rol sale del token', async () => {
    const res = await request(app).post('/api/sedes').set({ ...conRol('tecnico'), 'x-rol': 'admin' }).send({});
    esperarError(res, 403, 'SIN_PERMISO');
  });

  test('token alterado (se cambia el rol sin volver a firmar) → 401', async () => {
    const [cabecera, , firma] = tokenDe('tecnico').split('.');
    const datosFalsos = Buffer.from(JSON.stringify({ rol: 'admin', sub: '4' })).toString('base64url');
    const res = await request(app).post('/api/sedes').set('Authorization', `Bearer ${cabecera}.${datosFalsos}.${firma}`).send({});
    esperarError(res, 401, 'NO_AUTENTICADO');
  });

  test('la ruta de prueba /api/prueba-auth ya no existe', async () => {
    esperarError(await request(app).get('/api/prueba-auth').set(ADMIN), 404, 'NO_ENCONTRADO');
  });
});

describe('orden de las comprobaciones: 401 → 403 → 400 → 404', () => {
  test('sin token y con datos inválidos → 401, no 400', async () => {
    esperarError(await request(app).post('/api/servicios').send({ precio: -1 }), 401, 'NO_AUTENTICADO');
  });

  test('sin token, un id inexistente de un recurso privado → 401: no revela si existe', async () => {
    esperarError(await request(app).get('/api/reservas/999'), 401, 'NO_AUTENTICADO');
  });

  test('sin el rol y con datos inválidos → 403, no 400', async () => {
    esperarError(await request(app).post('/api/sedes').set(RECEPCION).send({}), 403, 'SIN_PERMISO');
  });

  test('sin el rol, un id inexistente → 403, no 404', async () => {
    esperarError(await request(app).delete('/api/servicios/999').set(RECEPCION), 403, 'SIN_PERMISO');
  });

  test('un intento rechazado no modifica nada', async () => {
    await request(app).delete('/api/sedes/3').set(LECTOR);
    await request(app).put('/api/servicios/1').set(RECEPCION).send({ precio: 1 });

    const sedes = (await request(app).get('/api/sedes')).body;
    const servicio = (await request(app).get('/api/servicios/1')).body;
    expect(sedes).toHaveLength(3);
    expect(servicio.precio).toBe(380);
  });
});

describe('defensa básica', () => {
  test('helmet: cabeceras seguras y sin X-Powered-By', async () => {
    const res = await request(app).get('/api/salud');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  test('CORS: un origen de la lista recibe permiso con credenciales', async () => {
    const res = await request(app).get('/api/sedes').set('Origin', 'http://localhost:3000');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  test('CORS: un origen fuera de la lista no recibe permiso', async () => {
    const res = await request(app).get('/api/sedes').set('Origin', 'https://sitio-malicioso.example');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('rutas que no existen', () => {
  test('404 · ruta desconocida, con el mismo contrato de error', async () => {
    const res = await request(app).get('/api/sucursales').set(LECTOR);
    esperarError(res, 404, 'NO_ENCONTRADO');
    expect(res.body.ruta).toBe('GET /api/sucursales');
  });
});
