// El filtro bajo_stock acepta 'true' y '1' (el validador permite ambos). Antes '1' se ignoraba.
jest.mock('../../src/config/db', () => ({ pool: { query: jest.fn().mockResolvedValue([[]]) } }));

const { pool } = require('../../src/config/db');
const repositorio = require('../../src/repositories/repuestos.repository');

const sqlDe = () => pool.query.mock.calls.at(-1)[0];

describe('repuestos.repository · filtro bajo_stock', () => {
  beforeEach(() => pool.query.mockClear());

  test.each(['true', '1', true])('bajo_stock=%p filtra por stock mínimo', async (valor) => {
    await repositorio.findAll({ bajo_stock: valor });
    expect(sqlDe()).toContain('stock <= stock_minimo');
  });

  test.each(['false', '0', undefined])('bajo_stock=%p no filtra', async (valor) => {
    await repositorio.findAll({ bajo_stock: valor });
    expect(sqlDe()).not.toContain('stock <= stock_minimo');
  });
});
