// Integración de promociones (Fase 4): rutas, validadores, servicio y errores reales; datos en memoria.
jest.mock('../../src/repositories/promociones.repository', () => require('../helpers/bd-comercial').promocionesRepo);

const { request, app, esperarError, esperarValidacion } = require('../helpers/api');
const bd = require('../helpers/bd-comercial');
const { conRol } = require('../helpers/sesion');
const { hoyISO, sumarDias } = require('../../src/utils/fechas');

const GERENTE = conRol('gerente');
const ASESOR = conRol('asesor');
const hoy = hoyISO();
const nueva = {
  codigo: 'verano25', descripcion: 'Verano: 25 % en alineamiento', servicio_id: 4,
  descuento_pct: 25, fecha_inicio: hoy, fecha_fin: sumarDias(hoy, 60),
};

beforeEach(() => bd.reiniciar());

describe('GET /api/promociones', () => {
  test('200 · solo las activas, y cada una dice si está vigente', async () => {
    const res = await request(app).get('/api/promociones').set(ASESOR);

    expect(res.status).toBe(200);
    expect(res.body.map((p) => p.codigo)).toEqual(['MAZDA20', 'KODO10', 'FRENOS15']);
    expect(res.body.find((p) => p.codigo === 'FRENOS15').vigente).toBe(false);
    expect(res.body.find((p) => p.codigo === 'MAZDA20')).toMatchObject({ vigente: true, servicio_nombre: 'Mantenimiento 10 000 km' });
  });

  test('?vigentes=true · solo las que se pueden usar hoy', async () => {
    const res = await request(app).get('/api/promociones?vigentes=true').set(ASESOR);
    expect(res.body.map((p) => p.codigo)).toEqual(['MAZDA20', 'KODO10']);
  });

  test('?servicio_id=1 · las del servicio y las que valen para todos', async () => {
    const res = await request(app).get('/api/promociones?servicio_id=1').set(ASESOR);
    expect(res.body.map((p) => p.codigo)).toEqual(['MAZDA20', 'KODO10']);
  });

  test('?incluir_inactivas=true · también la desactivada', async () => {
    const res = await request(app).get('/api/promociones?incluir_inactivas=true').set(ASESOR);
    expect(res.body.map((p) => p.codigo)).toContain('APAGADA5');
  });

  test('404 · una promoción desactivada no se ve por id', async () => {
    esperarError(await request(app).get('/api/promociones/4').set(ASESOR), 404, 'NO_ENCONTRADO');
  });
});

describe('POST /api/promociones', () => {
  test('201 · crea, guarda el código en mayúsculas y nace vigente', async () => {
    const res = await request(app).post('/api/promociones').set(GERENTE).send(nueva);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: 5, codigo: 'VERANO25', descuento_pct: 25, activa: true, vigente: true });
  });

  test('sin servicio_id vale para todos los servicios', async () => {
    const res = await request(app).post('/api/promociones').set(GERENTE).send({ ...nueva, servicio_id: null });
    expect(res.status).toBe(201);
    expect(res.body.servicio_id).toBeNull();
  });

  test('REGLA · 400 si la fecha de fin es anterior a la de inicio', async () => {
    const res = await request(app).post('/api/promociones').set(GERENTE)
      .send({ ...nueva, fecha_inicio: sumarDias(hoy, 10), fecha_fin: sumarDias(hoy, 5) });
    esperarError(res, 400, 'SOLICITUD_INVALIDA');
    expect(res.body.mensaje).toContain('no puede ser anterior');
  });

  test('400 · una promoción que ya terminó nacería vencida', async () => {
    const res = await request(app).post('/api/promociones').set(GERENTE)
      .send({ ...nueva, fecha_inicio: sumarDias(hoy, -10), fecha_fin: sumarDias(hoy, -1) });
    esperarError(res, 400, 'SOLICITUD_INVALIDA');
  });

  test.each([
    ['repetido', 'MAZDA20', 'Ya existe'],
    ['de una promoción desactivada', 'apagada5', 'desactivada (id 4)'],
  ])('409 · código %s', async (_caso, codigo, texto) => {
    const res = await request(app).post('/api/promociones').set(GERENTE).send({ ...nueva, codigo });
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain(texto);
  });

  test('404 · servicio inexistente', async () => {
    esperarError(await request(app).post('/api/promociones').set(GERENTE).send({ ...nueva, servicio_id: 99 }), 404, 'NO_ENCONTRADO');
  });

  test.each([
    ['sin código', { codigo: undefined }, 'codigo'],
    ['código con espacios', { codigo: 'MI PROMO' }, 'codigo'],
    ['descuento 0', { descuento_pct: 0 }, 'descuento_pct'],
    ['descuento mayor a 100', { descuento_pct: 120 }, 'descuento_pct'],
    ['descuento con decimales', { descuento_pct: 12.5 }, 'descuento_pct'],
    ['fecha inexistente', { fecha_fin: '2026-02-30' }, 'fecha_fin'],
    ['descripción con etiquetas', { descripcion: '<script>x</script>' }, 'descripcion'],
    ['envía activa', { activa: false }, 'activa'],
  ])('400 · %s', async (_caso, cambio, campoConError) => {
    const res = await request(app).post('/api/promociones').set(GERENTE).send({ ...nueva, ...cambio });
    expect(esperarValidacion(res)).toContain(campoConError);
  });
});

describe('PUT y DELETE /api/promociones/:id', () => {
  test('200 · cambia el descuento y deja a la promoción para todos los servicios', async () => {
    const res = await request(app).put('/api/promociones/1').set(GERENTE).send({ descuento_pct: 30, servicio_id: null });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ descuento_pct: 30, servicio_id: null, codigo: 'MAZDA20' });
  });

  test('400 · el código no se edita', async () => {
    expect(esperarValidacion(await request(app).put('/api/promociones/1').set(GERENTE).send({ codigo: 'OTRO' }))).toContain('codigo');
  });

  test('REGLA en PUT · 400 si la nueva fecha de fin queda antes del inicio guardado', async () => {
    const res = await request(app).put('/api/promociones/1').set(GERENTE).send({ fecha_fin: sumarDias(hoy, -20) });
    esperarError(res, 400, 'SOLICITUD_INVALIDA');
  });

  test('204 · DELETE la desactiva (no la borra) y ya no aparece', async () => {
    expect((await request(app).delete('/api/promociones/3').set(GERENTE)).status).toBe(204);
    expect(bd.datos().promociones.find((p) => p.id === 3).activa).toBe(false);
    esperarError(await request(app).delete('/api/promociones/3').set(GERENTE), 404, 'NO_ENCONTRADO');
  });

  test('403 · el asesor puede ver, pero no crear promociones', async () => {
    esperarError(await request(app).post('/api/promociones').set(ASESOR).send(nueva), 403, 'SIN_PERMISO');
  });
});
