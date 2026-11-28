// Paginación de listados (Fase 1): ?pagina=&limite= con máximo 100; el total viaja en cabeceras.
const { request, app, esperarValidacion, reiniciarDatos } = require('../helpers/api');

beforeEach(reiniciarDatos);

describe('GET /api/sedes con paginación', () => {
  test('sin parámetros: todo (hasta 100) y el total en X-Total-Count', async () => {
    const res = await request(app).get('/api/sedes');

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(3);
    expect(res.headers['x-total-count']).toBe('3');
    expect(res.headers['x-pagina']).toBe('1');
    expect(res.headers['x-limite']).toBe('100');
  });

  test('limite=2 → 2 elementos, total 3', async () => {
    const res = await request(app).get('/api/sedes?limite=2');

    expect(res.body.map((s) => s.id)).toEqual([1, 2]);
    expect(res.headers['x-total-count']).toBe('3');
  });

  test('pagina=2&limite=2 → el tercero', async () => {
    const res = await request(app).get('/api/sedes?pagina=2&limite=2');

    expect(res.body.map((s) => s.id)).toEqual([3]);
  });

  test('una página más allá del final → arreglo vacío, no error', async () => {
    const res = await request(app).get('/api/sedes?pagina=9&limite=2');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test.each([
    ['limite mayor a 100', 'limite=101', 'limite'],
    ['limite cero', 'limite=0', 'limite'],
    ['pagina cero', 'pagina=0', 'pagina'],
    ['pagina que no es número', 'pagina=dos', 'pagina'],
  ])('400 · %s', async (_caso, consulta, campo) => {
    expect(esperarValidacion(await request(app).get(`/api/sedes?${consulta}`))).toContain(campo);
  });

  test('401 antes que 400 · sin token, una paginación inválida en un recurso protegido no se valida', async () => {
    const res = await request(app).get('/api/usuarios?pagina=0');

    expect(res.status).toBe(401);
  });

  test('un GET por id no se pagina ni lleva X-Total-Count', async () => {
    const res = await request(app).get('/api/sedes/1');

    expect(res.body.id).toBe(1);
    expect(res.headers['x-total-count']).toBeUndefined();
  });

  test('los parámetros de paginación no afectan a un POST', async () => {
    const { ADMIN } = require('../helpers/api');
    const res = await request(app).post('/api/sedes?limite=999').set(ADMIN).send({});

    expect(res.status).toBe(400);
    expect(esperarValidacion(res)).not.toContain('limite');
  });
});
