// Integración de pruebas de manejo (Fase 4): rutas, validadores, servicio y errores reales; datos en memoria.
jest.mock('../../src/repositories/clientes.repository', () => require('../helpers/bd-clientes').clientesRepo);
jest.mock('../../src/repositories/catalogo.repository', () => require('../helpers/bd-comercial').catalogoRepo);
jest.mock('../../src/repositories/pruebas-manejo.repository', () => require('../helpers/bd-comercial').pruebasRepo);

const { request, app, esperarError, esperarValidacion } = require('../helpers/api');
const bd = require('../helpers/bd-comercial');
const { conRol } = require('../helpers/sesion');
const { hoyISO, sumarDias } = require('../../src/utils/fechas');

const ASESOR = conRol('asesor');
let nueva;

beforeEach(() => {
  bd.reiniciar();
  nueva = { catalogo_id: 2, sede_id: 1, contacto_id: 2, fecha: bd.diaHabil(4), hora: '11:00', licencia: 'q99887766' };
});

describe('GET /api/pruebas-manejo', () => {
  test('200 · ordenadas por fecha y hora, con auto, sede y cliente', async () => {
    const res = await request(app).get('/api/pruebas-manejo').set(ASESOR);

    expect(res.status).toBe(200);
    expect(res.body.map((p) => p.id)).toEqual([4, 3, 1, 2]);
    expect(res.body.find((p) => p.id === 1)).toMatchObject({ vehiculo: 'CX-5 Touring 2026', cliente_nombre: 'Lucía Ramírez' });
  });

  test('?estado=solicitada', async () => {
    expect((await request(app).get('/api/pruebas-manejo?estado=solicitada').set(ASESOR)).body.map((p) => p.id)).toEqual([2]);
  });
});

describe('POST /api/pruebas-manejo', () => {
  test('201 · nace solicitada y guarda la licencia en mayúsculas', async () => {
    const res = await request(app).post('/api/pruebas-manejo').set(ASESOR).send(nueva);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: 5, estado: 'solicitada', licencia: 'Q99887766', hora: '11:00' });
  });

  test('REGLA · 409 si ese auto ya tiene prueba en la misma sede, fecha y hora', async () => {
    const ocupada = bd.datos().pruebas.find((p) => p.id === 1);
    const res = await request(app).post('/api/pruebas-manejo').set(ASESOR)
      .send({ ...nueva, catalogo_id: 4, fecha: ocupada.fecha, hora: '10:00' });
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain('Ese auto ya tiene una prueba');
  });

  test('201 · el mismo auto a la misma hora, pero en otra sede, sí se puede', async () => {
    const ocupada = bd.datos().pruebas.find((p) => p.id === 1);
    const res = await request(app).post('/api/pruebas-manejo').set(ASESOR)
      .send({ ...nueva, catalogo_id: 4, sede_id: 2, fecha: ocupada.fecha, hora: '10:00' });
    expect(res.status).toBe(201);
  });

  test('409 · el cliente ya tiene otra prueba a esa hora', async () => {
    const ocupada = bd.datos().pruebas.find((p) => p.id === 1);
    const res = await request(app).post('/api/pruebas-manejo').set(ASESOR)
      .send({ ...nueva, contacto_id: 1, fecha: ocupada.fecha, hora: '10:00' });
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain('El cliente ya tiene');
  });

  test('201 · un horario de una prueba cancelada queda libre', async () => {
    const cancelada = bd.datos().pruebas.find((p) => p.id === 4);
    cancelada.fecha = nueva.fecha;
    cancelada.hora = nueva.hora;
    expect((await request(app).post('/api/pruebas-manejo').set(ASESOR).send({ ...nueva, catalogo_id: 4, sede_id: 2 })).status).toBe(201);
  });

  test.each([
    ['en el pasado', () => ({ fecha: sumarDias(hoyISO(), -1) }), 'pasada'],
    ['a más de 30 días', () => ({ fecha: bd.diaHabil(45) }), '30 días'],
    ['un domingo en una sede que no abre', () => ({ fecha: bd.domingo() }), 'domingos'],
    ['antes de que abra la sede', () => ({ hora: '07:30' }), 'horario'],
    ['sin tiempo para terminar antes del cierre', () => ({ hora: '17:30' }), 'horario'],
  ])('400 · agenda %s', async (_caso, cambio, texto) => {
    const res = await request(app).post('/api/pruebas-manejo').set(ASESOR).send({ ...nueva, ...cambio() });
    esperarError(res, 400, 'SOLICITUD_INVALIDA');
    expect(res.body.mensaje).toContain(texto);
  });

  test.each([
    ['cliente inexistente', { contacto_id: 99 }],
    ['auto inactivo', { catalogo_id: 9 }],
    ['sede inexistente', { sede_id: 99 }],
  ])('404 · %s', async (_caso, cambio) => {
    esperarError(await request(app).post('/api/pruebas-manejo').set(ASESOR).send({ ...nueva, ...cambio }), 404, 'NO_ENCONTRADO');
  });

  test.each([
    ['licencia sin letra', { licencia: '123456789' }, 'licencia'],
    ['licencia corta', { licencia: 'Q123' }, 'licencia'],
    ['hora sin formato', { hora: '11h' }, 'hora'],
    ['fecha inexistente', { fecha: '2026-02-30' }, 'fecha'],
    ['envía el estado', { estado: 'confirmada' }, 'estado'],
  ])('400 · %s', async (_caso, cambio, campoConError) => {
    expect(esperarValidacion(await request(app).post('/api/pruebas-manejo').set(ASESOR).send({ ...nueva, ...cambio }))).toContain(campoConError);
  });
});

describe('PUT y PATCH /api/pruebas-manejo/:id', () => {
  test('200 · reprograma la hora', async () => {
    const res = await request(app).put('/api/pruebas-manejo/2').set(ASESOR).send({ hora: '15:00' });
    expect(res.body).toMatchObject({ hora: '15:00', estado: 'solicitada' });
  });

  test('409 · no se reprograma encima de otra prueba del mismo auto', async () => {
    const ocupada = bd.datos().pruebas.find((p) => p.id === 1);
    bd.datos().pruebas.find((p) => p.id === 2).catalogo_id = 4;
    const res = await request(app).put('/api/pruebas-manejo/2').set(ASESOR).send({ fecha: ocupada.fecha, hora: '10:00' });
    esperarError(res, 409, 'CONFLICTO');
  });

  test('409 · una cancelada no se reprograma', async () => {
    esperarError(await request(app).put('/api/pruebas-manejo/4').set(ASESOR).send({ hora: '10:00' }), 409, 'CONFLICTO');
  });

  test('200 · solicitada → confirmada → cancelada', async () => {
    expect((await request(app).patch('/api/pruebas-manejo/2').set(ASESOR).send({ estado: 'confirmada' })).body.estado).toBe('confirmada');
    expect((await request(app).patch('/api/pruebas-manejo/2').set(ASESOR).send({ estado: 'cancelada' })).body.estado).toBe('cancelada');
  });

  test('409 · solicitada no salta a realizada', async () => {
    const res = await request(app).patch('/api/pruebas-manejo/2').set(ASESOR).send({ estado: 'realizada' });
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain('confirmada o cancelada');
  });

  test('409 · no se marca realizada una prueba que todavía no pasa', async () => {
    const res = await request(app).patch('/api/pruebas-manejo/1').set(ASESOR).send({ estado: 'realizada' });
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain('aún no');
  });

  test('200 · confirmada de hace dos días → realizada', async () => {
    expect((await request(app).patch('/api/pruebas-manejo/3').set(ASESOR).send({ estado: 'realizada' })).body.estado).toBe('realizada');
  });

  test('403 · el técnico no agenda pruebas de manejo', async () => {
    esperarError(await request(app).post('/api/pruebas-manejo').set(conRol('tecnico')).send(nueva), 403, 'SIN_PERMISO');
  });
});
