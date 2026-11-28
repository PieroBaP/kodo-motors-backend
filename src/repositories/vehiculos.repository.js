// Repositorio de vehículos: único lugar con SQL de la tabla vehiculos.
const { pool } = require('../config/db');

const COLUMNAS = 'id, placa, modelo, anio, color, kilometraje, contacto_id, activo';

async function listar({ placa, contacto_id, modelo, incluirInactivos = false } = {}) {
  const condiciones = [];
  const valores = [];
  if (!incluirInactivos) condiciones.push('activo = 1');
  if (placa) {
    condiciones.push('placa = ?');
    valores.push(placa);
  }
  if (contacto_id) {
    condiciones.push('contacto_id = ?');
    valores.push(contacto_id);
  }
  if (modelo) {
    condiciones.push('modelo = ?');
    valores.push(modelo);
  }
  const donde = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const [filas] = await pool.query(`SELECT ${COLUMNAS} FROM vehiculos ${donde} ORDER BY placa`, valores);
  return filas;
}

async function buscarPorId(id, { incluirInactivos = false } = {}) {
  const filtro = incluirInactivos ? '' : ' AND activo = 1';
  const [filas] = await pool.query(`SELECT ${COLUMNAS} FROM vehiculos WHERE id = ?${filtro}`, [id]);
  return filas[0] || null;
}

// Sin filtro de activo: la placa es UNIQUE también para los vehículos dados de baja
async function buscarPorPlaca(placa) {
  const [filas] = await pool.query('SELECT id, activo FROM vehiculos WHERE placa = ?', [placa]);
  return filas[0] || null;
}

async function contarActivosDeCliente(contactoId) {
  const [filas] = await pool.query('SELECT COUNT(*) AS total FROM vehiculos WHERE contacto_id = ? AND activo = 1', [contactoId]);
  return Number(filas[0].total);
}

async function crear({ placa, modelo, anio, color, kilometraje, contacto_id }) {
  const [resultado] = await pool.query(
    'INSERT INTO vehiculos (placa, modelo, anio, color, kilometraje, contacto_id) VALUES (?, ?, ?, ?, ?, ?)',
    [placa, modelo, anio, color ?? null, kilometraje, contacto_id],
  );
  return resultado.insertId;
}

async function actualizar(id, { placa, modelo, anio, color, kilometraje, contacto_id }) {
  await pool.query(
    `UPDATE vehiculos SET placa = ?, modelo = ?, anio = ?, color = ?, kilometraje = ?, contacto_id = ?
      WHERE id = ? AND activo = 1`,
    [placa, modelo, anio, color ?? null, kilometraje, contacto_id, id],
  );
}

async function darDeBaja(id) {
  const [resultado] = await pool.query('UPDATE vehiculos SET activo = 0 WHERE id = ? AND activo = 1', [id]);
  return resultado.affectedRows > 0;
}

/** Lo que impide dar de baja: citas vigentes y órdenes que aún no se entregan. */
async function contarPendientes(id) {
  const [filas] = await pool.query(
    `SELECT
       (SELECT COUNT(*) FROM reservas WHERE vehiculo_id = ? AND activo = 1 AND estado IN ('pendiente','confirmada')) AS citas,
       (SELECT COUNT(*) FROM ordenes_servicio WHERE vehiculo_id = ? AND estado <> 'entregado') AS ordenes`,
    [id, id],
  );
  return { citas: Number(filas[0].citas), ordenes: Number(filas[0].ordenes) };
}

module.exports = {
  listar,
  buscarPorId,
  buscarPorPlaca,
  contarActivosDeCliente,
  crear,
  actualizar,
  darDeBaja,
  contarPendientes,
};
