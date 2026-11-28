// Repositorio de repuestos usados en una orden (tabla orden_repuestos) y del stock que mueven.
// Todo menos listarDeOrden corre dentro de una transacción (`db` = conexión de conTransaccion).
const { pool } = require('../config/db');

async function listarDeOrden(ordenId, db = pool) {
  const [filas] = await db.query(
    `SELECT orp.repuesto_id, r.codigo, r.nombre, orp.cantidad, orp.precio_unitario,
            ROUND(orp.cantidad * orp.precio_unitario, 2) AS subtotal
       FROM orden_repuestos orp
       JOIN repuestos r ON r.id = orp.repuesto_id
      WHERE orp.orden_id = ?
      ORDER BY orp.id`,
    [ordenId],
  );
  return filas;
}

/** Bloquea la fila del repuesto: dos órdenes que piden la última unidad se atienden una tras otra. */
async function bloquearRepuesto(id, db) {
  const [filas] = await db.query(
    'SELECT id, codigo, nombre, modelo_compatible, stock, precio, activo FROM repuestos WHERE id = ? FOR UPDATE',
    [id],
  );
  return filas[0] || null;
}

/** Devuelve false si no alcanzó el stock (segunda barrera, además de la revisión del servicio). */
async function descontarStock(id, cantidad, db) {
  const [resultado] = await db.query('UPDATE repuestos SET stock = stock - ? WHERE id = ? AND stock >= ?', [cantidad, id, cantidad]);
  return resultado.affectedRows === 1;
}

async function devolverStock(id, cantidad, db) {
  await db.query('UPDATE repuestos SET stock = stock + ? WHERE id = ?', [cantidad, id]);
}

async function bloquearLinea(ordenId, repuestoId, db) {
  const [filas] = await db.query(
    'SELECT orden_id, repuesto_id, cantidad, precio_unitario FROM orden_repuestos WHERE orden_id = ? AND repuesto_id = ? FOR UPDATE',
    [ordenId, repuestoId],
  );
  return filas[0] || null;
}

/** Si el repuesto ya estaba en la orden, suma la cantidad y conserva el precio con que entró. */
async function agregarLinea({ ordenId, repuestoId, cantidad, precioUnitario }, db) {
  await db.query(
    `INSERT INTO orden_repuestos (orden_id, repuesto_id, cantidad, precio_unitario) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE cantidad = cantidad + VALUES(cantidad)`,
    [ordenId, repuestoId, cantidad, precioUnitario],
  );
}

async function quitarLinea(ordenId, repuestoId, db) {
  await db.query('DELETE FROM orden_repuestos WHERE orden_id = ? AND repuesto_id = ?', [ordenId, repuestoId]);
}

async function totalDeOrden(ordenId, db) {
  const [filas] = await db.query(
    'SELECT COALESCE(SUM(cantidad * precio_unitario), 0) AS total FROM orden_repuestos WHERE orden_id = ?',
    [ordenId],
  );
  return Number(filas[0].total);
}

module.exports = {
  listarDeOrden,
  bloquearRepuesto,
  descontarStock,
  devolverStock,
  bloquearLinea,
  agregarLinea,
  quitarLinea,
  totalDeOrden,
};
