// Repositorio de recordatorios: único lugar con SQL de la tabla recordatorios.
const { pool } = require('../config/db');

const SELECT_RECORDATORIO = `
  SELECT r.id, r.vehiculo_id, v.placa, ct.nombre AS cliente_nombre, r.servicio_id, s.nombre AS servicio_nombre,
         DATE_FORMAT(r.fecha_programada, '%Y-%m-%d') AS fecha_programada, r.canal, r.estado, r.nota
    FROM recordatorios r
    JOIN vehiculos v ON v.id = r.vehiculo_id
    JOIN contactos ct ON ct.id = v.contacto_id
    JOIN servicios s ON s.id = r.servicio_id`;

/** por_enviar: los pendientes cuya fecha ya llegó (la lista de trabajo del día). */
async function listar({ estado, vehiculo_id, porEnviar = false } = {}) {
  const condiciones = [];
  const valores = [];
  if (porEnviar) condiciones.push("r.estado = 'pendiente' AND r.fecha_programada <= CURDATE()");
  if (estado) {
    condiciones.push('r.estado = ?');
    valores.push(estado);
  }
  if (vehiculo_id) {
    condiciones.push('r.vehiculo_id = ?');
    valores.push(vehiculo_id);
  }
  const donde = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const [filas] = await pool.query(`${SELECT_RECORDATORIO} ${donde} ORDER BY r.fecha_programada, r.id`, valores);
  return filas;
}

async function buscarPorId(id) {
  const [filas] = await pool.query(`${SELECT_RECORDATORIO} WHERE r.id = ?`, [id]);
  return filas[0] || null;
}

async function buscarPendiente(vehiculoId, servicioId) {
  const [filas] = await pool.query(
    "SELECT id FROM recordatorios WHERE vehiculo_id = ? AND servicio_id = ? AND estado = 'pendiente'",
    [vehiculoId, servicioId],
  );
  return filas[0] || null;
}

async function crear({ vehiculo_id, servicio_id, fecha_programada, canal, nota }) {
  const [resultado] = await pool.query(
    `INSERT INTO recordatorios (vehiculo_id, servicio_id, fecha_programada, canal, nota)
     VALUES (?, ?, ?, ?, ?)`,
    [vehiculo_id, servicio_id, fecha_programada, canal, nota ?? null],
  );
  return resultado.insertId;
}

async function actualizar(id, { fecha_programada, canal, nota }) {
  await pool.query(
    "UPDATE recordatorios SET fecha_programada = ?, canal = ?, nota = ? WHERE id = ? AND estado = 'pendiente'",
    [fecha_programada, canal, nota ?? null, id],
  );
}

async function cambiarEstado(id, estadoActual, estadoNuevo) {
  const [resultado] = await pool.query(
    'UPDATE recordatorios SET estado = ? WHERE id = ? AND estado = ?',
    [estadoNuevo, id, estadoActual],
  );
  return resultado.affectedRows === 1;
}

module.exports = { listar, buscarPorId, buscarPendiente, crear, actualizar, cambiarEstado };
