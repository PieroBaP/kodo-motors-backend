// Repositorio de promociones: único lugar con SQL de la tabla promociones.
const { pool } = require('../config/db');

const SELECT_PROMOCION = `
  SELECT p.id, p.codigo, p.descripcion, p.servicio_id, s.nombre AS servicio_nombre, p.descuento_pct,
         DATE_FORMAT(p.fecha_inicio, '%Y-%m-%d') AS fecha_inicio, DATE_FORMAT(p.fecha_fin, '%Y-%m-%d') AS fecha_fin,
         p.activa
    FROM promociones p
    LEFT JOIN servicios s ON s.id = p.servicio_id`;

async function listar({ servicio_id, vigentes = false, incluirInactivas = false } = {}) {
  const condiciones = [];
  const valores = [];
  if (!incluirInactivas || vigentes) condiciones.push('p.activa = 1');
  if (vigentes) condiciones.push('CURDATE() BETWEEN p.fecha_inicio AND p.fecha_fin');
  if (servicio_id) {
    // Las promociones sin servicio valen para todos, así que también aparecen
    condiciones.push('(p.servicio_id = ? OR p.servicio_id IS NULL)');
    valores.push(servicio_id);
  }
  const donde = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const [filas] = await pool.query(`${SELECT_PROMOCION} ${donde} ORDER BY p.fecha_fin DESC, p.id`, valores);
  return filas;
}

async function buscarPorId(id) {
  const [filas] = await pool.query(`${SELECT_PROMOCION} WHERE p.id = ? AND p.activa = 1`, [id]);
  return filas[0] || null;
}

// Sin filtro de activa: el código es UNIQUE también para las promociones desactivadas
async function buscarPorCodigo(codigo) {
  const [filas] = await pool.query('SELECT id, activa FROM promociones WHERE codigo = ?', [codigo]);
  return filas[0] || null;
}

async function crear({ codigo, descripcion, servicio_id, descuento_pct, fecha_inicio, fecha_fin }) {
  const [resultado] = await pool.query(
    `INSERT INTO promociones (codigo, descripcion, servicio_id, descuento_pct, fecha_inicio, fecha_fin)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [codigo, descripcion, servicio_id ?? null, descuento_pct, fecha_inicio, fecha_fin],
  );
  return resultado.insertId;
}

async function actualizar(id, { descripcion, servicio_id, descuento_pct, fecha_inicio, fecha_fin }) {
  await pool.query(
    `UPDATE promociones SET descripcion = ?, servicio_id = ?, descuento_pct = ?, fecha_inicio = ?, fecha_fin = ?
      WHERE id = ? AND activa = 1`,
    [descripcion, servicio_id ?? null, descuento_pct, fecha_inicio, fecha_fin, id],
  );
}

async function desactivar(id) {
  const [resultado] = await pool.query('UPDATE promociones SET activa = 0 WHERE id = ? AND activa = 1', [id]);
  return resultado.affectedRows > 0;
}

module.exports = { listar, buscarPorId, buscarPorCodigo, crear, actualizar, desactivar };
