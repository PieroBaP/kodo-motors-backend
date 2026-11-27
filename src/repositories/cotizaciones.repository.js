// Repositorio de cotizaciones: único lugar con SQL de la tabla cotizaciones.
const { pool } = require('../config/db');

const SELECT_COTIZACION = `
  SELECT co.id, co.contacto_id, ct.nombre AS cliente_nombre, co.catalogo_id, ca.modelo, ca.version, ca.anio,
         co.precio_lista, co.descuento_pct, co.forma_pago,
         DATE_FORMAT(co.fecha_emision, '%Y-%m-%d') AS fecha_emision, co.estado
    FROM cotizaciones co
    JOIN contactos ct ON ct.id = co.contacto_id
    JOIN catalogo ca ON ca.id = co.catalogo_id`;

async function listar({ estado, contacto_id } = {}) {
  const condiciones = [];
  const valores = [];
  if (estado) {
    condiciones.push('co.estado = ?');
    valores.push(estado);
  }
  if (contacto_id) {
    condiciones.push('co.contacto_id = ?');
    valores.push(contacto_id);
  }
  const donde = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const [filas] = await pool.query(`${SELECT_COTIZACION} ${donde} ORDER BY co.fecha_emision DESC, co.id DESC`, valores);
  return filas;
}

async function buscarPorId(id) {
  const [filas] = await pool.query(`${SELECT_COTIZACION} WHERE co.id = ?`, [id]);
  return filas[0] || null;
}

/** Cotizaciones vigentes del mismo cliente para el mismo auto (el servicio decide si ya vencieron). */
async function vigentesDe(contactoId, catalogoId) {
  const [filas] = await pool.query(
    `SELECT id, estado, DATE_FORMAT(fecha_emision, '%Y-%m-%d') AS fecha_emision
       FROM cotizaciones WHERE contacto_id = ? AND catalogo_id = ? AND estado = 'vigente'`,
    [contactoId, catalogoId],
  );
  return filas;
}

async function crear({ contacto_id, catalogo_id, precio_lista, descuento_pct, forma_pago }) {
  const [resultado] = await pool.query(
    `INSERT INTO cotizaciones (contacto_id, catalogo_id, precio_lista, descuento_pct, forma_pago)
     VALUES (?, ?, ?, ?, ?)`,
    [contacto_id, catalogo_id, precio_lista, descuento_pct, forma_pago],
  );
  return resultado.insertId;
}

async function actualizar(id, { descuento_pct, forma_pago }) {
  await pool.query(
    "UPDATE cotizaciones SET descuento_pct = ?, forma_pago = ? WHERE id = ? AND estado = 'vigente'",
    [descuento_pct, forma_pago, id],
  );
}

// "AND estado = ?" evita que dos peticiones a la vez cambien el mismo estado dos veces
async function cambiarEstado(id, estadoActual, estadoNuevo) {
  const [resultado] = await pool.query(
    'UPDATE cotizaciones SET estado = ? WHERE id = ? AND estado = ?',
    [estadoNuevo, id, estadoActual],
  );
  return resultado.affectedRows === 1;
}

module.exports = { listar, buscarPorId, vigentesDe, crear, actualizar, cambiarEstado };
