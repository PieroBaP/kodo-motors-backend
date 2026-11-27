// Repositorio de pagos: único lugar con SQL de la tabla pagos.
const { pool } = require('../config/db');

const COLUMNAS = 'id, orden_id, monto, metodo, codigo_operacion, estado, fecha_pago';

async function listarDeOrden(ordenId, db = pool) {
  const [filas] = await db.query(`SELECT ${COLUMNAS} FROM pagos WHERE orden_id = ? ORDER BY fecha_pago, id`, [ordenId]);
  return filas;
}

async function buscarPorId(id, db = pool) {
  const [filas] = await db.query(`SELECT ${COLUMNAS} FROM pagos WHERE id = ?`, [id]);
  return filas[0] || null;
}

async function existeCodigo(codigo, db) {
  const [filas] = await db.query('SELECT id FROM pagos WHERE codigo_operacion = ?', [codigo]);
  return filas.length > 0;
}

async function bloquear(id, ordenId, db) {
  const [filas] = await db.query(`SELECT ${COLUMNAS} FROM pagos WHERE id = ? AND orden_id = ? FOR UPDATE`, [id, ordenId]);
  return filas[0] || null;
}

async function crear({ orden_id, monto, metodo, codigo_operacion, estado }, db) {
  const [resultado] = await db.query(
    'INSERT INTO pagos (orden_id, monto, metodo, codigo_operacion, estado) VALUES (?, ?, ?, ?, ?)',
    [orden_id, monto, metodo, codigo_operacion ?? null, estado],
  );
  return resultado.insertId;
}

async function cambiarEstado(id, estado, db) {
  await db.query('UPDATE pagos SET estado = ? WHERE id = ?', [estado, id]);
}

module.exports = { listarDeOrden, buscarPorId, existeCodigo, bloquear, crear, cambiarEstado };
