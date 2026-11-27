/**
 * Consultas de solo lectura sobre las tablas de las que depende Reservas.
 * Sedes y servicios tienen su propio CRUD; aquí solo se verifica que el ID exista
 * y esté activo antes de guardar una reserva (borrado lógico).
 */
const { pool } = require('../config/db');

// tabla y columna son constantes de este archivo, nunca datos del usuario
async function existeActivo(tabla, columnaActiva, id) {
  const [rows] = await pool.query(
    `SELECT id FROM ${tabla} WHERE id = ? AND ${columnaActiva} = 1 LIMIT 1`,
    [id],
  );
  return rows.length > 0;
}


const existeSede = (id) => existeActivo('sedes', 'activa', id);
const existeServicio = (id) => existeActivo('servicios', 'activo', id);
// Un vehículo dado de baja ya no puede agendar citas (Fase 2)
const existeVehiculo = (id) => existeActivo('vehiculos', 'activo', id);


module.exports = {
  existeSede,
  existeServicio,
  existeVehiculo,
};
