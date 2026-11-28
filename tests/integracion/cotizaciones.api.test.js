// Integración de cotizaciones (Fase 4): rutas, validadores, servicio y errores reales; datos en memoria.
jest.mock('../../src/repositories/clientes.repository', () => require('../helpers/bd-clientes').clientesRepo);
jest.mock('../../src/repositories/catalogo.repository', () => require('../helpers/bd-comercial').catalogoRepo);
jest.mock('../../src/repositories/cotizaciones.repository', () => require('../helpers/bd-comercial').cotizacionesRepo);

const { request, app, esperarError, esperarValidacion } = require('../helpers/api');
const bd = require('../helpers/bd-comercial');
const { conRol } = require('../helpers/sesion');
const { hoyISO, sumarDias } = require('../../src/utils/fechas');

const ASESOR = conRol('asesor');
const nueva = { contacto_id: 3, catalogo_id: 4, descuento_pct: 3.5, forma_pago: 'leasing' };

beforeEach(() => bd.reiniciar());

describe('GET /api/cotizaciones', () => {
  test('200 · con cliente, auto, precio final y si venció', async () => {
    const res = await request(app).get('/api/cotizaciones').set(ASESOR);

    expect(res.status).toBe(200);
    expect(res.body.map((c) => c.id)).toEqual([1, 3, 2]);
    expect(res.body[0]).toMatchObject({
      cliente_nombre: 'Carlos Huamán', vehiculo: 'CX-5 Touring 2026', precio_final: 37990.5, vencida: false,
    });
    expect(res.body.find((c) => c.id === 3).vencida).toBe(true);
  });

  test('?estado=aceptada', async () => {
    const res = await request(app).get('/api/cotizaciones?estado=aceptada').set(ASESOR);
    expect(res.body.map((c) => c.id)).toEqual([2]);
  });
});

describe('POST /api/cotizaciones', () => {
  test('REGLA · 201 y el precio sale del catálogo, válida por 15 días', async () => {
    const res = await request(app).post('/api/cotizaciones').set(ASESOR).send(nueva);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      id: 4, precio_lista: 39990, descuento_pct: 3.5, precio_final: 38590.35, estado: 'vigente',
      fecha_emision: hoyISO(), valida_hasta: sumarDias(hoyISO(), 15),
    });
  });

  test('REGLA · 400 si el cliente intenta poner el precio', async () => {
    const res = await request(app).post('/api/cotizaciones').set(ASESOR).send({ ...nueva, precio_lista: 1 });
    expect(esperarValidacion(res)).toContain('precio_lista');
  });

  test('409 · el cliente ya tiene una cotización vigente para ese auto', async () => {
    const res = await request(app).post('/api/cotizaciones').set(ASESOR).send({ ...nueva, contacto_id: 2 });
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain('cotización 1');
  });

  test('201 · una cotización vencida no impide emitir otra', async () => {
    expect((await request(app).post('/api/cotizaciones').set(ASESOR).send({ ...nueva, catalogo_id: 2 })).status).toBe(201);
  });

  test('409 · auto sin stock', async () => {
    const res = await request(app).post('/api/cotizaciones').set(ASESOR).send({ ...nueva, catalogo_id: 6 });
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain('no tiene stock');
  });

  test.each([
    ['cliente inexistente', { contacto_id: 99 }],
    ['cliente dado de baja', { contacto_id: 4 }],
    ['auto inactivo en el catálogo', { catalogo_id: 9 }],
  ])('404 · %s', async (_caso, cambio) => {
    esperarError(await request(app).post('/api/cotizaciones').set(ASESOR).send({ ...nueva, ...cambio }), 404, 'NO_ENCONTRADO');
  });

  test.each([
    ['descuento mayor al tope', { descuento_pct: 15 }, 'descuento_pct'],
    ['descuento negativo', { descuento_pct: -1 }, 'descuento_pct'],
    ['descuento con 3 decimales', { descuento_pct: 2.555 }, 'descuento_pct'],
    ['forma de pago desconocida', { forma_pago: 'trueque' }, 'forma_pago'],
    ['sin cliente', { contacto_id: undefined }, 'contacto_id'],
    ['envía el estado', { estado: 'aceptada' }, 'estado'],
  ])('400 · %s', async (_caso, cambio, campoConError) => {
    expect(esperarValidacion(await request(app).post('/api/cotizaciones').set(ASESOR).send({ ...nueva, ...cambio }))).toContain(campoConError);
  });
});

describe('PUT y PATCH /api/cotizaciones/:id', () => {
  test('200 · cambia descuento y forma de pago de una vigente', async () => {
    const res = await request(app).put('/api/cotizaciones/1').set(ASESOR).send({ descuento_pct: 10, forma_pago: 'contado' });
    expect(res.body).toMatchObject({ descuento_pct: 10, forma_pago: 'contado', precio_final: 35991 });
  });

  test('409 · una aceptada no se edita', async () => {
    esperarError(await request(app).put('/api/cotizaciones/2').set(ASESOR).send({ forma_pago: 'credito' }), 409, 'CONFLICTO');
  });

  test('200 · vigente → aceptada', async () => {
    const res = await request(app).patch('/api/cotizaciones/1').set(ASESOR).send({ estado: 'aceptada' });
    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('aceptada');
  });

  test('409 · una vencida no se puede aceptar (dice cuándo venció)', async () => {
    const res = await request(app).patch('/api/cotizaciones/3').set(ASESOR).send({ estado: 'aceptada' });
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain('venció');
  });

  test('200 · una vencida sí se puede rechazar', async () => {
    expect((await request(app).patch('/api/cotizaciones/3').set(ASESOR).send({ estado: 'rechazada' })).body.estado).toBe('rechazada');
  });

  test('409 · aceptada es final: no vuelve a rechazada', async () => {
    const res = await request(app).patch('/api/cotizaciones/2').set(ASESOR).send({ estado: 'rechazada' });
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain('ya no puede cambiar');
  });

  test('409 · no se acepta si el auto se quedó sin stock', async () => {
    bd.datos().catalogo.find((c) => c.id === 4).stock = 0;
    esperarError(await request(app).patch('/api/cotizaciones/1').set(ASESOR).send({ estado: 'aceptada' }), 409, 'CONFLICTO');
  });

  test('400 · estado que no existe', async () => {
    expect(esperarValidacion(await request(app).patch('/api/cotizaciones/1').set(ASESOR).send({ estado: 'vendida' }))).toContain('estado');
  });

  test('404 · no hay DELETE: una cotización se rechaza, no se borra', async () => {
    expect((await request(app).delete('/api/cotizaciones/1').set(ASESOR)).status).toBe(404);
  });
});
