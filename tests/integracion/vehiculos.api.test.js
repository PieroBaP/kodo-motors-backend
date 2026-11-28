// Integración de vehículos e historial (Fase 2): rutas, validadores, servicio y errores reales; datos en memoria.
jest.mock('../../src/repositories/clientes.repository', () => require('../helpers/bd-clientes').clientesRepo);
jest.mock('../../src/repositories/vehiculos.repository', () => require('../helpers/bd-clientes').vehiculosRepo);
jest.mock('../../src/repositories/historial.repository', () => require('../helpers/bd-clientes').historialRepo);

const { request, app, esperarError, esperarValidacion } = require('../helpers/api');
const bd = require('../helpers/bd-clientes');
const { conRol } = require('../helpers/sesion');

const ASESOR = conRol('asesor');
const TECNICO = conRol('tecnico');
const nuevo = { placa: 'fgh-852', modelo: 'CX-30', anio: 2025, color: 'Polymetal', kilometraje: 1200, contacto_id: 2 };

beforeEach(() => bd.reiniciar());

describe('GET /api/vehiculos', () => {
  test('200 · activos ordenados por placa, con los campos que usa Reservas', async () => {
    const res = await request(app).get('/api/vehiculos').set(TECNICO);

    expect(res.status).toBe(200);
    expect(res.body.map((v) => v.placa)).toEqual(['ABC-123', 'BXD-456', 'CKM-789', 'DLP-321']);
    expect(Object.keys(res.body[0])).toEqual(expect.arrayContaining(['id', 'placa', 'modelo', 'anio', 'contacto_id']));
  });

  test.each([
    ['por placa (en minúsculas)', 'placa=abc-123', [1]],
    ['por cliente', 'contacto_id=1', [1, 4]],
    ['por modelo', 'modelo=CX-30', [3]],
  ])('filtra %s', async (_caso, consulta, ids) => {
    const res = await request(app).get(`/api/vehiculos?${consulta}`).set(TECNICO);
    expect(res.body.map((v) => v.id)).toEqual(ids);
  });

  test('400 · modelo que no es Mazda', async () => {
    expect(esperarValidacion(await request(app).get('/api/vehiculos?modelo=Corolla').set(TECNICO))).toContain('modelo');
  });
});

describe('POST /api/vehiculos', () => {
  test('201 · crea y guarda la placa en mayúsculas', async () => {
    const res = await request(app).post('/api/vehiculos').set(ASESOR).send(nuevo);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: 6, ...nuevo, placa: 'FGH-852', activo: true });
  });

  test('kilometraje y color son opcionales', async () => {
    const res = await request(app).post('/api/vehiculos').set(ASESOR).send({ placa: 'JKL-111', modelo: 'MX-5', anio: 2026, contacto_id: 3 });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ kilometraje: 0, color: null });
  });

  test('409 · placa repetida', async () => {
    esperarError(await request(app).post('/api/vehiculos').set(ASESOR).send({ ...nuevo, placa: 'abc-123' }), 409, 'CONFLICTO');
  });

  test('409 · placa de un vehículo dado de baja (dice cuál)', async () => {
    const res = await request(app).post('/api/vehiculos').set(ASESOR).send({ ...nuevo, placa: 'ZZZ-999' });
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain('dado de baja (id 5)');
  });

  test.each([
    ['cliente inexistente', 99],
    ['cliente dado de baja', 4],
  ])('404 · %s', async (_caso, contactoId) => {
    esperarError(await request(app).post('/api/vehiculos').set(ASESOR).send({ ...nuevo, contacto_id: contactoId }), 404, 'NO_ENCONTRADO');
  });

  test.each([
    ['sin placa', { placa: undefined }, 'placa'],
    ['placa sin guion', { placa: 'ABC123' }, 'placa'],
    ['placa que empieza con número', { placa: '1BC-123' }, 'placa'],
    ['modelo que no es Mazda', { modelo: 'Hilux' }, 'modelo'],
    ['año muy antiguo', { anio: 1985 }, 'anio'],
    ['año del futuro lejano', { anio: new Date().getFullYear() + 2 }, 'anio'],
    ['kilometraje negativo', { kilometraje: -5 }, 'kilometraje'],
    ['kilometraje con decimales', { kilometraje: 10.5 }, 'kilometraje'],
    ['sin cliente', { contacto_id: undefined }, 'contacto_id'],
    ['color con etiquetas', { color: '<b>rojo</b>' }, 'color'],
    ['campo desconocido', { vin: 'JM3KFBDM1N0123456' }, 'vin'],
  ])('400 · %s', async (_caso, cambio, campo) => {
    expect(esperarValidacion(await request(app).post('/api/vehiculos').set(ASESOR).send({ ...nuevo, ...cambio }))).toContain(campo);
  });

  test('403 · el técnico solo lee', async () => {
    esperarError(await request(app).post('/api/vehiculos').set(TECNICO).send(nuevo), 403, 'SIN_PERMISO');
  });
});

describe('PUT /api/vehiculos/:id', () => {
  test('200 · el kilometraje sube', async () => {
    const res = await request(app).put('/api/vehiculos/1').set(ASESOR).send({ kilometraje: 30000 });
    expect(res.status).toBe(200);
    expect(res.body.kilometraje).toBe(30000);
  });

  test('200 · el mismo kilometraje también vale', async () => {
    expect((await request(app).put('/api/vehiculos/1').set(ASESOR).send({ kilometraje: 28500 })).status).toBe(200);
  });

  test('409 · el kilometraje no puede bajar', async () => {
    const res = await request(app).put('/api/vehiculos/1').set(ASESOR).send({ kilometraje: 1000 });
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toBe('El kilometraje no puede bajar: el registrado es 28500 km');
  });

  test('200 · pasa a otro cliente (venta del auto)', async () => {
    const res = await request(app).put('/api/vehiculos/4').set(ASESOR).send({ contacto_id: 3 });
    expect(res.body.contacto_id).toBe(3);
  });

  test('404 · pasar a un cliente dado de baja', async () => {
    esperarError(await request(app).put('/api/vehiculos/4').set(ASESOR).send({ contacto_id: 4 }), 404, 'NO_ENCONTRADO');
  });

  test('409 · cambiar a la placa de otro vehículo', async () => {
    esperarError(await request(app).put('/api/vehiculos/1').set(ASESOR).send({ placa: 'BXD-456' }), 409, 'CONFLICTO');
  });
});

describe('DELETE /api/vehiculos/:id', () => {
  test('409 · con cita vigente u orden sin entregar', async () => {
    const res = await request(app).delete('/api/vehiculos/1').set(ASESOR);
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain('1 cita(s) vigente(s) y 1 orden(es) sin entregar');
  });

  test('204 · sin pendientes; deja de aparecer en el listado', async () => {
    expect((await request(app).delete('/api/vehiculos/2').set(ASESOR)).status).toBe(204);
    const lista = await request(app).get('/api/vehiculos').set(ASESOR);
    expect(lista.body.map((v) => v.id)).not.toContain(2);
  });
});

describe('GET /api/vehiculos/:id/historial', () => {
  test('200 · citas, órdenes con pagos, saldo y encuesta, y un resumen', async () => {
    const res = await request(app).get('/api/vehiculos/1/historial').set(TECNICO);

    expect(res.status).toBe(200);
    expect(res.body.vehiculo).toMatchObject({ id: 1, placa: 'ABC-123' });
    expect(res.body.cliente).toMatchObject({ id: 1, nombre: 'Lucía Ramírez' });
    expect(res.body.reservas).toHaveLength(1);
    expect(res.body.ordenes.map((o) => o.id)).toEqual([1, 5]);

    const orden1 = res.body.ordenes.find((o) => o.id === 1);
    expect(orden1.pagos).toHaveLength(2);
    expect(orden1.saldo).toBe(180); // 380 − 200 aprobado; el pago rechazado no cuenta
    expect(orden1.encuesta).toMatchObject({ puntuacion: 5 });

    expect(res.body.resumen).toEqual({
      citas: 1, ordenes: 2, total_pagado: 200, saldo_pendiente: 240, puntuacion_promedio: 5,
    });
  });

  test('un vehículo sin visitas tiene el historial vacío', async () => {
    const res = await request(app).get('/api/vehiculos/3/historial').set(TECNICO);
    expect(res.body.resumen).toEqual({ citas: 0, ordenes: 0, total_pagado: 0, saldo_pendiente: 0, puntuacion_promedio: null });
  });

  test('el historial de un vehículo dado de baja se conserva', async () => {
    const res = await request(app).get('/api/vehiculos/5/historial').set(TECNICO);
    expect(res.status).toBe(200);
    expect(res.body.vehiculo.activo).toBe(false);
  });

  test('404 · vehículo inexistente', async () => {
    esperarError(await request(app).get('/api/vehiculos/99/historial').set(TECNICO), 404, 'NO_ENCONTRADO');
  });

  test('403 · almacén no ve datos de clientes', async () => {
    esperarError(await request(app).get('/api/vehiculos/1/historial').set(conRol('almacen')), 403, 'SIN_PERMISO');
  });
});
