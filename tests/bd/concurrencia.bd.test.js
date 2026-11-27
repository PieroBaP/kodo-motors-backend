// Concurrencia contra MySQL/MariaDB REAL (Fase 3): lo que una base en memoria no puede probar.
// No corre con `npm test`: necesita la base levantada. Uso:  npm run test:bd
// Crea sus propios datos (prefijo ZQ-) y los borra al terminar, sin tocar el seed.
require('dotenv').config({ quiet: true });

const correr = process.env.PRUEBAS_BD === '1' ? describe : describe.skip;

correr('concurrencia real (FOR UPDATE + transacciones)', () => {
  const { pool } = require('../../src/config/db');
  const ordenRepuestos = require('../../src/services/orden-repuestos.service');
  const pagos = require('../../src/services/pagos.service');

  const creados = { contacto: null, vehiculos: [], ordenes: [], repuesto: null };

  async function crearOrdenAbierta(placa, costo) {
    const [v] = await pool.query(
      "INSERT INTO vehiculos (placa, modelo, anio, kilometraje, contacto_id) VALUES (?, 'CX-5', 2024, 0, ?)",
      [placa, creados.contacto],
    );
    creados.vehiculos.push(v.insertId);
    const [o] = await pool.query(
      `INSERT INTO ordenes_servicio (vehiculo_id, sede_id, servicio_id, tecnico, km_ingreso, precio_servicio, costo)
       VALUES (?, 1, 5, 'Prueba BD', 0, ?, ?)`,
      [v.insertId, costo, costo],
    );
    creados.ordenes.push(o.insertId);
    return o.insertId;
  }

  beforeAll(async () => {
    const [c] = await pool.query("INSERT INTO contactos (nombre, telefono) VALUES ('Prueba Concurrencia', '900000001')");
    creados.contacto = c.insertId;
    const [r] = await pool.query(
      "INSERT INTO repuestos (codigo, nombre, modelo_compatible, stock, precio) VALUES ('ZQ-ULTIMO', 'Último repuesto', 'Todos', 1, 30)",
    );
    creados.repuesto = r.insertId;
  });

  afterAll(async () => {
    const ids = creados.ordenes.length ? creados.ordenes : [0];
    await pool.query('DELETE FROM pagos WHERE orden_id IN (?)', [ids]);
    await pool.query('DELETE FROM orden_repuestos WHERE orden_id IN (?)', [ids]);
    await pool.query('DELETE FROM ordenes_servicio WHERE id IN (?)', [ids]);
    if (creados.vehiculos.length) await pool.query('DELETE FROM vehiculos WHERE id IN (?)', [creados.vehiculos]);
    await pool.query('DELETE FROM repuestos WHERE id = ?', [creados.repuesto]);
    await pool.query('DELETE FROM contactos WHERE id = ?', [creados.contacto]);
    await pool.end();
  });

  test('dos órdenes piden el último repuesto a la vez: solo una gana y el stock queda en 0', async () => {
    const [a, b] = [await crearOrdenAbierta('ZQA-001', 60), await crearOrdenAbierta('ZQB-002', 60)];

    const resultados = await Promise.allSettled([
      ordenRepuestos.agregar(a, { repuesto_id: creados.repuesto, cantidad: 1 }),
      ordenRepuestos.agregar(b, { repuesto_id: creados.repuesto, cantidad: 1 }),
    ]);

    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const perdedor = resultados.find((r) => r.status === 'rejected');
    expect(perdedor.reason.status).toBe(409);

    const [[repuesto]] = await pool.query('SELECT stock FROM repuestos WHERE id = ?', [creados.repuesto]);
    const [lineas] = await pool.query('SELECT orden_id FROM orden_repuestos WHERE repuesto_id = ?', [creados.repuesto]);
    expect(repuesto.stock).toBe(0);
    expect(lineas).toHaveLength(1);
  });

  test('dos pagos que juntos superan el saldo: solo uno se aprueba', async () => {
    const orden = await crearOrdenAbierta('ZQC-003', 100);

    const resultados = await Promise.allSettled([
      pagos.registrar(orden, { monto: 80, metodo: 'efectivo' }),
      pagos.registrar(orden, { monto: 80, metodo: 'efectivo' }),
    ]);

    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const [[{ total }]] = await pool.query(
      "SELECT COALESCE(SUM(monto), 0) AS total FROM pagos WHERE orden_id = ? AND estado = 'aprobado'",
      [orden],
    );
    expect(Number(total)).toBe(80);
  });
});
