// Repositorio de clientes: único lugar con SQL de la tabla contactos.
const { pool } = require('../config/db');

const COLUMNAS = 'id, nombre, telefono, email, acepta_whatsapp, activo';

// En LIKE, % y _ son comodines: se escapan para que el texto del usuario se busque tal cual
const escaparLike = (texto) => texto.replace(/[\\%_]/g, (c) => `\\${c}`);

async function listar({ buscar, incluirInactivos = false } = {}) {
  const condiciones = [];
  const valores = [];
  if (!incluirInactivos) condiciones.push('activo = 1');
  if (buscar) {
    condiciones.push('(nombre LIKE ? OR telefono LIKE ?)');
    const patron = escaparLike(buscar);
    valores.push(`%${patron}%`, `${patron}%`);
  }
  const donde = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const [filas] = await pool.query(`SELECT ${COLUMNAS} FROM contactos ${donde} ORDER BY nombre, id`, valores);
  return filas;
}

async function buscarPorId(id, { incluirInactivos = false } = {}) {
  const filtro = incluirInactivos ? '' : ' AND activo = 1';
  const [filas] = await pool.query(`SELECT ${COLUMNAS} FROM contactos WHERE id = ?${filtro}`, [id]);
  return filas[0] || null;
}

// Sin filtro de activo: el teléfono es UNIQUE también para los clientes dados de baja
async function buscarPorTelefono(telefono) {
  const [filas] = await pool.query('SELECT id, activo FROM contactos WHERE telefono = ?', [telefono]);
  return filas[0] || null;
}

async function crear({ nombre, telefono, email, acepta_whatsapp }) {
  const [resultado] = await pool.query(
    'INSERT INTO contactos (nombre, telefono, email, acepta_whatsapp) VALUES (?, ?, ?, ?)',
    [nombre, telefono, email ?? null, acepta_whatsapp],
  );
  return resultado.insertId;
}

async function actualizar(id, { nombre, telefono, email, acepta_whatsapp }) {
  await pool.query(
    'UPDATE contactos SET nombre = ?, telefono = ?, email = ?, acepta_whatsapp = ? WHERE id = ? AND activo = 1',
    [nombre, telefono, email ?? null, acepta_whatsapp, id],
  );
}

async function darDeBaja(id) {
  const [resultado] = await pool.query('UPDATE contactos SET activo = 0 WHERE id = ? AND activo = 1', [id]);
  return resultado.affectedRows > 0;
}

module.exports = { listar, buscarPorId, buscarPorTelefono, crear, actualizar, darDeBaja };
