// Integración de clientes (Fase 2): rutas, validadores, servicio y errores reales; datos en memoria.
jest.mock('../../src/repositories/clientes.repository', () => require('../helpers/bd-clientes').clientesRepo);
jest.mock('../../src/repositories/vehiculos.repository', () => require('../helpers/bd-clientes').vehiculosRepo);

const { request, app, esperarError, esperarValidacion } = require('../helpers/api');
const bd = require('../helpers/bd-clientes');
const { conRol } = require('../helpers/sesion');

const ASESOR = conRol('asesor');
const nuevo = { nombre: 'María Torres', telefono: '976543210', email: 'Maria.Torres@Mail.com', acepta_whatsapp: true };

beforeEach(() => bd.reiniciar());

describe('GET /api/clientes', () => {
  test('200 · solo activos, sin el dado de baja', async () => {
    const res = await request(app).get('/api/clientes').set(ASESOR);

    expect(res.status).toBe(200);
    expect(res.body.map((c) => c.id)).toEqual([1, 2, 3]);
    expect(res.body[0]).toEqual({
      id: 1, nombre: 'Lucía Ramírez', telefono: '987654321', email: 'lucia.ramirez@mail.com', acepta_whatsapp: true, activo: true,
    });
  });

  test('incluir_inactivos=true muestra también los dados de baja', async () => {
    const res = await request(app).get('/api/clientes?incluir_inactivos=true').set(ASESOR);
    expect(res.body).toHaveLength(4);
  });

  test.each([
    ['por nombre', 'buscar=andrea', [3]],
    ['por inicio de teléfono', 'buscar=9123', [2]],
  ])('buscar %s', async (_caso, consulta, ids) => {
    const res = await request(app).get(`/api/clientes?${consulta}`).set(ASESOR);
    expect(res.body.map((c) => c.id)).toEqual(ids);
  });

  test('400 · buscar de 1 carácter', async () => {
    expect(esperarValidacion(await request(app).get('/api/clientes?buscar=a').set(ASESOR))).toContain('buscar');
  });

  test('404 · cliente dado de baja', async () => {
    esperarError(await request(app).get('/api/clientes/4').set(ASESOR), 404, 'NO_ENCONTRADO');
  });
});

describe('POST /api/clientes', () => {
  test('201 · crea, normaliza el email y lo devuelve', async () => {
    const res = await request(app).post('/api/clientes').set(ASESOR).send(nuevo);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: 5, ...nuevo, email: 'maria.torres@mail.com', activo: true });
  });

  test('email y acepta_whatsapp son opcionales (WhatsApp por defecto true)', async () => {
    const res = await request(app).post('/api/clientes').set(ASESOR).send({ nombre: 'Luis Rojas', telefono: '923456789' });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ email: null, acepta_whatsapp: true });
  });

  test('409 · teléfono de otro cliente activo', async () => {
    const res = await request(app).post('/api/clientes').set(ASESOR).send({ ...nuevo, telefono: '987654321' });
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toBe('Ya existe un cliente con el teléfono 987654321');
  });

  test('409 · teléfono de un cliente dado de baja (dice cuál)', async () => {
    const res = await request(app).post('/api/clientes').set(ASESOR).send({ ...nuevo, telefono: '944000111' });
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain('dado de baja (id 4)');
  });

  test.each([
    ['teléfono como número', { telefono: 976543210 }, 'telefono'],
    ['teléfono de 8 dígitos', { telefono: '97654321' }, 'telefono'],
    ['teléfono fijo (no es celular)', { telefono: '014445566' }, 'telefono'],
    ['email mal formado', { email: 'maria@' }, 'email'],
    ['acepta_whatsapp como texto', { acepta_whatsapp: 'true' }, 'acepta_whatsapp'],
    ['acepta_whatsapp como 1', { acepta_whatsapp: 1 }, 'acepta_whatsapp'],
    ['nombre con números', { nombre: 'María 2' }, 'nombre'],
    ['nombre con etiquetas', { nombre: '<b>María</b>' }, 'nombre'],
    ['activo en el cuerpo', { activo: false }, 'activo'],
    ['campo desconocido', { dni: '12345678' }, 'dni'],
  ])('400 · %s', async (_caso, cambio, campo) => {
    expect(esperarValidacion(await request(app).post('/api/clientes').set(ASESOR).send({ ...nuevo, ...cambio }))).toContain(campo);
  });
});

describe('PUT /api/clientes/:id', () => {
  test('200 · cambia solo lo enviado', async () => {
    const res = await request(app).put('/api/clientes/2').set(ASESOR).send({ acepta_whatsapp: true });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: 2, nombre: 'Carlos Huamán', acepta_whatsapp: true });
  });

  test('puede conservar su propio teléfono', async () => {
    expect((await request(app).put('/api/clientes/1').set(ASESOR).send({ telefono: '987654321' })).status).toBe(200);
  });

  test('409 · cambiar al teléfono de otro', async () => {
    esperarError(await request(app).put('/api/clientes/1').set(ASESOR).send({ telefono: '912345678' }), 409, 'CONFLICTO');
  });

  test('400 · cuerpo vacío', async () => {
    esperarError(await request(app).put('/api/clientes/1').set(ASESOR).send({}), 400, 'SOLICITUD_INVALIDA');
  });
});

describe('DELETE /api/clientes/:id', () => {
  test('409 · cliente con vehículos activos', async () => {
    const res = await request(app).delete('/api/clientes/1').set(ASESOR);
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain('2 vehículo(s) activo(s)');
  });

  test('204 · cliente sin vehículos activos; después ya no aparece', async () => {
    bd.datos().vehiculos.find((v) => v.id === 3).activo = false;

    expect((await request(app).delete('/api/clientes/3').set(ASESOR)).status).toBe(204);
    esperarError(await request(app).get('/api/clientes/3').set(ASESOR), 404, 'NO_ENCONTRADO');
  });

  test('404 · ya estaba dado de baja', async () => {
    esperarError(await request(app).delete('/api/clientes/4').set(ASESOR), 404, 'NO_ENCONTRADO');
  });
});
