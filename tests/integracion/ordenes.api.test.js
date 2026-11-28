// Integración de órdenes de servicio (Fase 3): rutas, validadores, servicio, transacciones y errores reales;
// datos en memoria (tests/helpers/bd-taller.js). El ROLLBACK se simula restaurando el estado.
jest.mock('../../src/config/db', () => ({
  pool: {},
  probarConexion: async () => ({}),
  conTransaccion: (trabajo) => require('../helpers/bd-taller').conTransaccion(trabajo),
}));
jest.mock('../../src/repositories/ordenes.repository', () => require('../helpers/bd-taller').ordenesRepo);
jest.mock('../../src/repositories/orden-repuestos.repository', () => require('../helpers/bd-taller').ordenRepuestosRepo);
jest.mock('../../src/repositories/pagos.repository', () => require('../helpers/bd-taller').pagosRepo);

const { request, app, esperarError, esperarValidacion } = require('../helpers/api');
const bd = require('../helpers/bd-taller');
const { conRol } = require('../helpers/sesion');

const ASESOR = conRol('asesor');
const TECNICO = conRol('tecnico');
const nueva = { vehiculo_id: 3, sede_id: 1, servicio_id: 5, tecnico: 'Iván Torres', km_ingreso: 10000 };

const crear = (cuerpo, rol = ASESOR) => request(app).post('/api/ordenes').set(rol).send(cuerpo);
const mover = (id, estado, rol = TECNICO) => request(app).patch(`/api/ordenes/${id}`).set(rol).send({ estado });

beforeEach(() => bd.reiniciar());
afterEach(() => jest.restoreAllMocks());

describe('GET /api/ordenes', () => {
  test('200 · trae vehículo, cliente, sede, servicio, pagado y saldo', async () => {
    const res = await request(app).get('/api/ordenes').set(TECNICO);

    expect(res.status).toBe(200);
    expect(res.body.map((o) => o.id)).toEqual([2, 3, 1]);
    expect(res.body[0]).toMatchObject({
      vehiculo_placa: 'ABC-123', contacto_nombre: 'Lucía Ramírez', sede_nombre: 'Kodo Surquillo',
      servicio_nombre: 'Revisión de batería', costo: 105, pagado: 0, saldo: 105,
    });
  });

  test.each([
    ['por estado', 'estado=listo', [3]],
    ['por placa (en minúsculas)', 'placa=abc-123', [2, 1]],
    ['por vehículo', 'vehiculo_id=2', [3]],
  ])('filtra %s', async (_caso, consulta, ids) => {
    const res = await request(app).get(`/api/ordenes?${consulta}`).set(TECNICO);
    expect(res.body.map((o) => o.id)).toEqual(ids);
  });

  test('400 · estado que no existe', async () => {
    expect(esperarValidacion(await request(app).get('/api/ordenes?estado=perdido').set(TECNICO))).toContain('estado');
  });

  test('detalle con repuestos y pagos; un pago pendiente no cuenta como pagado', async () => {
    const res = await request(app).get('/api/ordenes/2').set(TECNICO);

    expect(res.status).toBe(200);
    expect(res.body.repuestos).toEqual([
      { repuesto_id: 1, codigo: 'PE01-14-302', nombre: 'Filtro de aceite', cantidad: 1, precio_unitario: 45, subtotal: 45 },
    ]);
    expect(res.body.pagos).toHaveLength(1);
    expect(res.body).toMatchObject({ pagado: 0, saldo: 105 });
  });

  test('404 · orden inexistente', async () => {
    esperarError(await request(app).get('/api/ordenes/999').set(TECNICO), 404, 'NO_ENCONTRADO');
  });
});

describe('POST /api/ordenes', () => {
  test('201 · nace en recibido, con el precio del servicio, y actualiza el kilometraje del auto', async () => {
    const res = await crear(nueva);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ estado: 'recibido', precio_servicio: 60, descuento: 0, costo: 60, saldo: 60, repuestos: [], pagos: [] });
    expect(bd.datos().vehiculos.find((v) => v.id === 3).kilometraje).toBe(10000);
  });

  test.each([
    ['MAZDA20 en su servicio', 'mazda20', 1, { descuento: 76, costo: 304, promocion_codigo: 'MAZDA20' }],
    ['KODO10 en cualquier servicio', 'KODO10', 5, { descuento: 6, costo: 54, promocion_codigo: 'KODO10' }],
  ])('201 · promoción %s', async (_caso, codigo, servicio, esperado) => {
    const res = await crear({ ...nueva, servicio_id: servicio, codigo_promocion: codigo });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject(esperado);
  });

  test.each([
    ['vencida', 'VENCIDA15', 3, 409],
    ['desactivada', 'APAGADA5', 5, 409],
    ['de otro servicio', 'MAZDA20', 5, 409],
    ['que no existe', 'NOEXISTE', 5, 404],
  ])('promoción %s → %i', async (_caso, codigo, servicio, estado) => {
    const res = await crear({ ...nueva, servicio_id: servicio, codigo_promocion: codigo });
    expect(res.status).toBe(estado);
    expect(bd.datos().ordenes).toHaveLength(3);
  });

  test('201 · desde una reserva confirmada: toma sus datos y la marca atendida', async () => {
    const res = await crear({ reserva_id: 1, tecnico: 'Iván Torres', km_ingreso: 10000 });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ reserva_id: 1, vehiculo_id: 3, sede_id: 1, servicio_id: 1, costo: 380 });
    expect(bd.datos().reservas.find((r) => r.id === 1).estado).toBe('atendida');
  });

  test.each([
    ['pendiente', { reserva_id: 2 }, 409],
    ['que no existe', { reserva_id: 99 }, 404],
    ['con otro vehículo', { reserva_id: 1, vehiculo_id: 2 }, 409],
  ])('reserva %s → %i', async (_caso, extra, estado) => {
    const res = await crear({ tecnico: 'Iván Torres', km_ingreso: 10000, ...extra });
    expect(res.status).toBe(estado);
  });

  test('409 · el vehículo ya tiene una orden abierta', async () => {
    esperarError(await crear({ ...nueva, vehiculo_id: 1, km_ingreso: 30000 }), 409, 'CONFLICTO');
  });

  test('409 · km_ingreso menor al del vehículo (odómetro no retrocede)', async () => {
    const res = await crear({ ...nueva, km_ingreso: 9000 });
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain('9800');
  });

  test.each([
    ['vehículo dado de baja', { vehiculo_id: 5, km_ingreso: 200000 }],
    ['sede cerrada', { sede_id: 9 }],
    ['servicio retirado', { servicio_id: 8 }],
  ])('404 · %s', async (_caso, extra) => {
    esperarError(await crear({ ...nueva, ...extra }), 404, 'NO_ENCONTRADO');
  });

  test('400 · el costo y el estado no los manda el cliente (así los envía hoy el backoffice)', async () => {
    const campos = esperarValidacion(await crear({ ...nueva, costo: 1, estado: 'entregado' }));
    expect(campos).toEqual(expect.arrayContaining(['costo', 'estado']));
  });

  test.each([
    ['sin vehículo ni reserva', { vehiculo_id: undefined }, 'vehiculo_id'],
    ['km como texto', { km_ingreso: 'mucho' }, 'km_ingreso'],
    ['sin técnico', { tecnico: '  ' }, 'tecnico'],
    ['campo desconocido', { prioridad: 'alta' }, 'prioridad'],
  ])('400 · %s', async (_caso, extra, campo) => {
    expect(esperarValidacion(await crear({ ...nueva, ...extra }))).toContain(campo);
  });

  test('403 · el técnico no abre órdenes', async () => {
    esperarError(await crear(nueva, TECNICO), 403, 'SIN_PERMISO');
  });

  test('ROLLBACK · si algo falla a mitad, ni la orden se crea ni la reserva cambia', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(bd.ordenesRepo, 'actualizarKilometraje').mockRejectedValueOnce(new Error('falla simulada'));

    const res = await crear({ reserva_id: 1, tecnico: 'Iván Torres', km_ingreso: 10000 });

    expect(res.status).toBe(500);
    expect(bd.datos().ordenes).toHaveLength(3);
    expect(bd.datos().reservas.find((r) => r.id === 1).estado).toBe('confirmada');
    expect(bd.transaccionesFallidas()).toBe(1);
  });
});

describe('PUT /api/ordenes/:id', () => {
  test('200 · cambia técnico y diagnóstico', async () => {
    const res = await request(app).put('/api/ordenes/2').set(ASESOR).send({ diagnostico: 'Batería con 40 % de carga' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ tecnico: 'Rosa Díaz', diagnostico: 'Batería con 40 % de carga' });
  });

  test('409 · una orden entregada no se edita', async () => {
    esperarError(await request(app).put('/api/ordenes/1').set(ASESOR).send({ tecnico: 'Otro' }), 409, 'CONFLICTO');
  });

  test('400 · el estado no se cambia por PUT', async () => {
    expect(esperarValidacion(await request(app).put('/api/ordenes/2').set(ASESOR).send({ estado: 'listo' }))).toContain('estado');
  });
});

describe('PATCH /api/ordenes/:id · tablero', () => {
  test('el técnico avanza una etapa a la vez hasta listo', async () => {
    for (const estado of ['diagnostico', 'en_proceso', 'listo']) {
      const res = await mover(2, estado);
      expect(res.status).toBe(200);
      expect(res.body.estado).toBe(estado);
    }
  });

  test.each([
    ['saltar etapas', 2, 'listo'],
    ['retroceder', 3, 'en_proceso'],
    ['repetir la etapa actual', 2, 'recibido'],
    ['mover una orden entregada', 1, 'listo'],
  ])('409 · %s', async (_caso, id, estado) => {
    esperarError(await mover(id, estado), 409, 'CONFLICTO');
  });

  test('200 · entrega una orden lista y pagada (guarda la fecha de entrega)', async () => {
    const res = await mover(3, 'entregado');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ estado: 'entregado', saldo: 0 });
    expect(res.body.fecha_entrega).not.toBeNull();
  });

  test('409 · no se entrega con saldo pendiente (y dice cuánto falta)', async () => {
    for (const estado of ['diagnostico', 'en_proceso', 'listo']) await mover(2, estado);
    const res = await mover(2, 'entregado');
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain('S/ 105.00');
  });

  test('400 · etapa que no existe', async () => {
    expect(esperarValidacion(await mover(2, 'volando'))).toContain('estado');
  });
});

describe('GET /api/ordenes/placa/:placa · seguimiento público', () => {
  test('200 sin token · muestra la orden abierta y nada del cliente ni de dinero', async () => {
    const res = await request(app).get('/api/ordenes/placa/abc-123');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ vehiculo_placa: 'ABC-123', estado: 'recibido', etapa: 1, total_etapas: 5 });
    for (const privado of ['contacto_nombre', 'contacto_telefono', 'costo', 'saldo', 'tecnico', 'diagnostico', 'id']) {
      expect(res.body).not.toHaveProperty(privado);
    }
  });

  test('404 · placa sin órdenes', async () => {
    esperarError(await request(app).get('/api/ordenes/placa/CKM-789'), 404, 'NO_ENCONTRADO');
  });

  test('400 · placa mal escrita', async () => {
    expect(esperarValidacion(await request(app).get('/api/ordenes/placa/ABC123'))).toContain('placa');
  });

  test('el resto de /api/ordenes sigue pidiendo token', async () => {
    esperarError(await request(app).get('/api/ordenes/2'), 401, 'NO_AUTENTICADO');
  });
});
