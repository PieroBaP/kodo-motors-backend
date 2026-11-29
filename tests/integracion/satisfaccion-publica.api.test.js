// Satisfacción pública para la portada del portal: solo números agregados, sin sesión.
const mockResumen = jest.fn();
jest.mock('../../src/repositories/satisfaccion.repository', () => ({ resumen: (...args) => mockResumen(...args) }));

const { request, app } = require('../helpers/api');

beforeEach(() => mockResumen.mockReset());

describe('GET /api/publico/satisfaccion', () => {
  test('200 · sin token; promedio con un decimal y % que recomienda, sin comentarios', async () => {
    mockResumen.mockResolvedValue({ total: 3, promedio: 4.6667, recomendarian: 0.6667 });
    const res = await request(app).get('/api/publico/satisfaccion');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ total: 3, promedio: 4.7, recomendarian_pct: 67 });
  });

  test('sin encuestas: promedio null (el portal muestra su valor por defecto)', async () => {
    mockResumen.mockResolvedValue({ total: 0, promedio: null, recomendarian: null });
    expect((await request(app).get('/api/publico/satisfaccion')).body).toEqual({ total: 0, promedio: null, recomendarian_pct: null });
  });

  test('las encuestas completas siguen pidiendo sesión', async () => {
    expect((await request(app).get('/api/encuestas')).status).toBe(401);
  });
});
