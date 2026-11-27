// Consultas de solo lectura para el historial de un vehículo: citas, órdenes, pagos y encuestas.
const { pool } = require('../config/db');

async function reservasDeVehiculo(vehiculoId) {
  const [filas] = await pool.query(
    `SELECT r.id, DATE_FORMAT(r.fecha, '%Y-%m-%d') AS fecha, TIME_FORMAT(r.hora, '%H:%i') AS hora, r.estado,
            s.nombre AS sede, sv.nombre AS servicio
       FROM reservas r
       JOIN sedes s ON s.id = r.sede_id
       JOIN servicios sv ON sv.id = r.servicio_id
      WHERE r.vehiculo_id = ? AND r.activo = 1
      ORDER BY r.fecha DESC, r.hora DESC`,
    [vehiculoId],
  );
  return filas;
}

async function ordenesDeVehiculo(vehiculoId) {
  const [filas] = await pool.query(
    `SELECT o.id, o.fecha_ingreso, o.estado, o.km_ingreso, o.costo, o.diagnostico, o.tecnico,
            s.nombre AS sede, sv.nombre AS servicio
       FROM ordenes_servicio o
       JOIN sedes s ON s.id = o.sede_id
       JOIN servicios sv ON sv.id = o.servicio_id
      WHERE o.vehiculo_id = ?
      ORDER BY o.fecha_ingreso DESC`,
    [vehiculoId],
  );
  return filas;
}

async function pagosDeOrdenes(ordenIds) {
  if (ordenIds.length === 0) return [];
  const [filas] = await pool.query(
    `SELECT id, orden_id, monto, metodo, estado, fecha_pago FROM pagos WHERE orden_id IN (?) ORDER BY fecha_pago`,
    [ordenIds],
  );
  return filas;
}

async function encuestasDeOrdenes(ordenIds) {
  if (ordenIds.length === 0) return [];
  const [filas] = await pool.query(
    'SELECT id, orden_id, puntuacion, recomendaria, comentario FROM encuestas WHERE orden_id IN (?) AND activo = 1',
    [ordenIds],
  );
  return filas;
}

module.exports = { reservasDeVehiculo, ordenesDeVehiculo, pagosDeOrdenes, encuestasDeOrdenes };
