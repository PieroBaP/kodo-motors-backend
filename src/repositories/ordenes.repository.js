// Repositorio de órdenes de servicio: único lugar con SQL de ordenes_servicio.
// Las funciones que reciben `db` se usan dentro de una transacción (conexión de conTransaccion);
// sin `db` usan el pool. "FOR UPDATE" bloquea la fila hasta el COMMIT: nadie más la cambia mientras tanto.
const { pool } = require('../config/db');

const SELECT_ORDEN = `
SELECT o.id, o.vehiculo_id, o.sede_id, o.servicio_id, o.reserva_id, o.tecnico, o.km_ingreso, o.diagnostico,
       o.precio_servicio, o.descuento, o.costo, o.estado, o.fecha_ingreso, o.fecha_entrega,
       v.placa AS vehiculo_placa, v.modelo AS vehiculo_modelo, v.anio AS vehiculo_anio, v.color AS vehiculo_color,
       c.nombre AS contacto_nombre, c.telefono AS contacto_telefono, c.email AS contacto_email,
       s.nombre AS sede_nombre, s.distrito AS sede_distrito,
       sv.nombre AS servicio_nombre, sv.categoria AS servicio_categoria, sv.precio AS servicio_precio,
       pr.codigo AS promocion_codigo,
       (SELECT COALESCE(SUM(pg.monto), 0) FROM pagos pg WHERE pg.orden_id = o.id AND pg.estado = 'aprobado') AS pagado
  FROM ordenes_servicio o
  JOIN vehiculos v   ON v.id = o.vehiculo_id
  JOIN contactos c   ON c.id = v.contacto_id
  JOIN sedes s       ON s.id = o.sede_id
  JOIN servicios sv  ON sv.id = o.servicio_id
  LEFT JOIN promociones pr ON pr.id = o.promocion_id`;

// ---------- Lecturas ----------

async function listar({ estado, sede_id, vehiculo_id, placa } = {}) {
  const condiciones = [];
  const valores = [];
  const filtrar = (sql, valor) => {
    condiciones.push(sql);
    valores.push(valor);
  };
  if (estado) filtrar('o.estado = ?', estado);
  if (sede_id) filtrar('o.sede_id = ?', sede_id);
  if (vehiculo_id) filtrar('o.vehiculo_id = ?', vehiculo_id);
  if (placa) filtrar('v.placa = ?', placa);
  const donde = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const [filas] = await pool.query(`${SELECT_ORDEN} ${donde} ORDER BY o.fecha_ingreso DESC, o.id DESC`, valores);
  return filas;
}

async function buscarPorId(id) {
  const [filas] = await pool.query(`${SELECT_ORDEN} WHERE o.id = ?`, [id]);
  return filas[0] || null;
}

/** La orden que importa al cliente: la abierta si hay una; si no, la última entregada. */
async function buscarUltimaPorPlaca(placa) {
  const [filas] = await pool.query(
    `${SELECT_ORDEN} WHERE v.placa = ? ORDER BY (o.estado <> 'entregado') DESC, o.fecha_ingreso DESC, o.id DESC LIMIT 1`,
    [placa],
  );
  return filas[0] || null;
}

// ---------- Dentro de transacciones ----------

async function bloquear(id, db) {
  const [filas] = await db.query(
    `SELECT id, vehiculo_id, servicio_id, estado, precio_servicio, descuento, costo
       FROM ordenes_servicio WHERE id = ? FOR UPDATE`,
    [id],
  );
  return filas[0] || null;
}

async function bloquearVehiculo(id, db) {
  const [filas] = await db.query('SELECT id, modelo, kilometraje FROM vehiculos WHERE id = ? AND activo = 1 FOR UPDATE', [id]);
  return filas[0] || null;
}

async function bloquearReserva(id, db) {
  const [filas] = await db.query(
    'SELECT id, vehiculo_id, sede_id, servicio_id, estado FROM reservas WHERE id = ? AND activo = 1 FOR UPDATE',
    [id],
  );
  return filas[0] || null;
}

async function modeloDelVehiculo(vehiculoId, db) {
  const [filas] = await db.query('SELECT modelo FROM vehiculos WHERE id = ?', [vehiculoId]);
  return filas[0]?.modelo ?? null;
}

async function buscarSedeActiva(id, db) {
  const [filas] = await db.query('SELECT id FROM sedes WHERE id = ? AND activa = 1', [id]);
  return filas[0] || null;
}

async function buscarServicioActivo(id, db) {
  const [filas] = await db.query('SELECT id, precio FROM servicios WHERE id = ? AND activo = 1', [id]);
  return filas[0] || null;
}

/** vigente = hoy está entre fecha_inicio y fecha_fin (fecha del servidor de base de datos). */
async function buscarPromocion(codigo, db) {
  const [filas] = await db.query(
    `SELECT id, codigo, servicio_id, descuento_pct, activa,
            (CURDATE() BETWEEN fecha_inicio AND fecha_fin) AS vigente
       FROM promociones WHERE codigo = ?`,
    [codigo],
  );
  const promo = filas[0];
  return promo ? { ...promo, vigente: Boolean(Number(promo.vigente)) } : null;
}

async function contarAbiertasDeVehiculo(vehiculoId, db) {
  const [filas] = await db.query(
    "SELECT COUNT(*) AS total FROM ordenes_servicio WHERE vehiculo_id = ? AND estado <> 'entregado'",
    [vehiculoId],
  );
  return Number(filas[0].total);
}

async function crear(datos, db) {
  const [resultado] = await db.query(
    `INSERT INTO ordenes_servicio
       (vehiculo_id, sede_id, servicio_id, reserva_id, promocion_id, tecnico, km_ingreso, diagnostico,
        precio_servicio, descuento, costo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      datos.vehiculo_id, datos.sede_id, datos.servicio_id, datos.reserva_id ?? null, datos.promocion_id ?? null,
      datos.tecnico, datos.km_ingreso, datos.diagnostico ?? null, datos.precio_servicio, datos.descuento, datos.costo,
    ],
  );
  return resultado.insertId;
}

async function marcarReservaAtendida(id, db) {
  await db.query("UPDATE reservas SET estado = 'atendida' WHERE id = ?", [id]);
}

async function actualizarKilometraje(vehiculoId, kilometraje, db) {
  await db.query('UPDATE vehiculos SET kilometraje = ? WHERE id = ? AND kilometraje < ?', [kilometraje, vehiculoId, kilometraje]);
}

async function actualizar(id, { tecnico, diagnostico }, db = pool) {
  await db.query('UPDATE ordenes_servicio SET tecnico = ?, diagnostico = ? WHERE id = ?', [tecnico, diagnostico ?? null, id]);
}

async function cambiarEstado(id, estado, db) {
  await db.query(
    `UPDATE ordenes_servicio SET estado = ?, fecha_entrega = IF(? = 'entregado', NOW(), fecha_entrega) WHERE id = ?`,
    [estado, estado, id],
  );
}

async function actualizarCosto(id, costo, db) {
  await db.query('UPDATE ordenes_servicio SET costo = ? WHERE id = ?', [costo, id]);
}

async function sumarPagosAprobados(id, db = pool) {
  const [filas] = await db.query(
    "SELECT COALESCE(SUM(monto), 0) AS total FROM pagos WHERE orden_id = ? AND estado = 'aprobado'",
    [id],
  );
  return Number(filas[0].total);
}

module.exports = {
  listar,
  buscarPorId,
  buscarUltimaPorPlaca,
  bloquear,
  bloquearVehiculo,
  bloquearReserva,
  modeloDelVehiculo,
  buscarSedeActiva,
  buscarServicioActivo,
  buscarPromocion,
  contarAbiertasDeVehiculo,
  crear,
  marcarReservaAtendida,
  actualizarKilometraje,
  actualizar,
  cambiarEstado,
  actualizarCosto,
  sumarPagosAprobados,
};
