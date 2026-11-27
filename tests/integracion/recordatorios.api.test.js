// Integración de recordatorios (Fase 4): rutas, validadores, servicio y errores reales; datos en memoria.
jest.mock('../../src/repositories/clientes.repository', () => require('../helpers/bd-clientes').clientesRepo);
jest.mock('../../src/repositories/vehiculos.repository', () => require('../helpers/bd-clientes').vehiculosRepo);
jest.mock('../../src/repositories/recordatorios.repository', () => require('../helpers/bd-comercial').recordatoriosRepo);

const { request, app, esperarError, esperarValidacion } = require('../helpers/api');
const bd = require('../helpers/bd-comercial');
const { conRol } = require('../helpers/sesion');
const { hoyISO, sumarDias } = require('../../src/utils/fechas');

const ASESOR = conRol('asesor');
const hoy = hoyISO();
const nuevo = { vehiculo_id: 1, servicio_id: 5, fecha_programada: sumarDias(hoy, 7), canal: 'whatsapp', nota: 'Batería con 3 años' };

beforeEach(() => bd.reiniciar());

describe('GET /api/recordatorios', () => {
  test('200 · ordenados por fecha, con placa, cliente y servicio', async () => {
    const res = await request(app).get('/api/recordatorios').set(ASESOR);

    expect(res.status).toBe(200);
    expect(res.body.map((r) => r.id)).toEqual([4, 3, 1, 2]);
    expect(res.body.find((r) => r.id === 1)).toMatchObject({
      placa: 'ABC-123', cliente_nombre: 'Lucía Ramírez', servicio_nombre: 'Mantenimiento 10 000 km',
    });
  });

  test('?por_enviar=true · la lista del día: pendientes cuya fecha ya llegó', async () => {
    expect((await request(app).get('/api/recordatorios?por_enviar=true').set(ASESOR)).body.map((r) => r.id)).toEqual([1]);
  });

  test('?vehiculo_id=3', async () => {
    expect((await request(app).get('/api/recordatorios?vehiculo_id=3').set(ASESOR)).body.map((r) => r.id)).toEqual([2]);
  });
});

describe('POST /api/recordatorios', () => {
  test('201 · nace pendiente', async () => {
    const res = await request(app).post('/api/recordatorios').set(ASESOR).send(nuevo);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: 5, estado: 'pendiente', canal: 'whatsapp', nota: 'Batería con 3 años' });
  });

  test('REGLA · 409 si ya hay uno pendiente para el mismo vehículo y servicio', async () => {
    const res = await request(app).post('/api/recordatorios').set(ASESOR).send({ ...nuevo, servicio_id: 1 });
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain('id 1');
  });

  test('201 · uno ya agendado no impide programar el siguiente', async () => {
    expect((await request(app).post('/api/recordatorios').set(ASESOR).send({ ...nuevo, vehiculo_id: 4, servicio_id: 1 })).status).toBe(201);
  });

  test('REGLA · 409 por WhatsApp a un cliente que no lo acepta', async () => {
    const res = await request(app).post('/api/recordatorios').set(ASESOR).send({ ...nuevo, vehiculo_id: 2 });
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain('no acepta mensajes por WhatsApp');
  });

  test('409 · por email a un cliente sin email', async () => {
    const res = await request(app).post('/api/recordatorios').set(ASESOR).send({ ...nuevo, vehiculo_id: 2, canal: 'email' });
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain('no tiene email');
  });

  test('201 · por llamada siempre se puede', async () => {
    expect((await request(app).post('/api/recordatorios').set(ASESOR).send({ ...nuevo, vehiculo_id: 2, canal: 'llamada' })).status).toBe(201);
  });

  test('400 · fecha programada en el pasado', async () => {
    esperarError(await request(app).post('/api/recordatorios').set(ASESOR).send({ ...nuevo, fecha_programada: sumarDias(hoy, -1) }), 400, 'SOLICITUD_INVALIDA');
  });

  test.each([
    ['vehículo dado de baja', { vehiculo_id: 5 }],
    ['vehículo inexistente', { vehiculo_id: 99 }],
    ['servicio inexistente', { servicio_id: 99 }],
  ])('404 · %s', async (_caso, cambio) => {
    esperarError(await request(app).post('/api/recordatorios').set(ASESOR).send({ ...nuevo, ...cambio }), 404, 'NO_ENCONTRADO');
  });

  test.each([
    ['canal desconocido', { canal: 'paloma' }, 'canal'],
    ['sin vehículo', { vehiculo_id: undefined }, 'vehiculo_id'],
    ['nota con etiquetas', { nota: '<b>hola</b>' }, 'nota'],
    ['nota muy larga', { nota: 'x'.repeat(201) }, 'nota'],
    ['envía el estado', { estado: 'enviado' }, 'estado'],
  ])('400 · %s', async (_caso, cambio, campoConError) => {
    expect(esperarValidacion(await request(app).post('/api/recordatorios').set(ASESOR).send({ ...nuevo, ...cambio }))).toContain(campoConError);
  });
});

describe('PUT y PATCH /api/recordatorios/:id', () => {
  test('200 · cambia fecha y canal de uno pendiente', async () => {
    const res = await request(app).put('/api/recordatorios/2').set(ASESOR).send({ fecha_programada: sumarDias(hoy, 3), canal: 'llamada' });
    expect(res.body).toMatchObject({ canal: 'llamada', fecha_programada: sumarDias(hoy, 3) });
  });

  test('409 · al editar también se revisa el canal', async () => {
    bd.datos().recordatorios.find((r) => r.id === 2).vehiculo_id = 2;
    esperarError(await request(app).put('/api/recordatorios/2').set(ASESOR).send({ canal: 'whatsapp' }), 409, 'CONFLICTO');
  });

  test('409 · uno ya enviado no se edita', async () => {
    esperarError(await request(app).put('/api/recordatorios/3').set(ASESOR).send({ canal: 'llamada' }), 409, 'CONFLICTO');
  });

  test('200 · pendiente → enviado → agendado', async () => {
    expect((await request(app).patch('/api/recordatorios/1').set(ASESOR).send({ estado: 'enviado' })).body.estado).toBe('enviado');
    expect((await request(app).patch('/api/recordatorios/1').set(ASESOR).send({ estado: 'agendado' })).body.estado).toBe('agendado');
  });

  test('409 · pendiente no salta a agendado', async () => {
    const res = await request(app).patch('/api/recordatorios/1').set(ASESOR).send({ estado: 'agendado' });
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain('enviado o descartado');
  });

  test('409 · agendado es final', async () => {
    esperarError(await request(app).patch('/api/recordatorios/4').set(ASESOR).send({ estado: 'descartado' }), 409, 'CONFLICTO');
  });
});
