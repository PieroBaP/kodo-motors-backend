// Repositorio de usuarios: único lugar con SQL de la tabla usuarios.
const { pool } = require('../config/db');

const COLUMNAS = 'id, nombre, email, rol, sede_id, activo';

async function findByEmail(email) {
  const [filas] = await pool.query(`SELECT ${COLUMNAS}, password_hash FROM usuarios WHERE email = ?`, [email]);
  return filas[0] || null;
}

async function findById(id) {
  const [filas] = await pool.query(`SELECT ${COLUMNAS} FROM usuarios WHERE id = ?`, [id]);
  return filas[0] || null;
}

async function findAll({ incluirInactivos = false, limite = 100, desplazamiento = 0 } = {}) {
  const donde = incluirInactivos ? '' : 'WHERE activo = 1';
  const [filas] = await pool.query(
    `SELECT ${COLUMNAS}, COUNT(*) OVER() AS total_filas FROM usuarios ${donde} ORDER BY id LIMIT ? OFFSET ?`,
    [limite, desplazamiento],
  );
  return filas;
}

async function create({ nombre, email, passwordHash, rol, sede_id }) {
  const [resultado] = await pool.query(
    'INSERT INTO usuarios (nombre, email, password_hash, rol, sede_id) VALUES (?, ?, ?, ?, ?)',
    [nombre, email, passwordHash, rol, sede_id ?? null],
  );
  return findById(resultado.insertId);
}

async function desactivar(id) {
  const [resultado] = await pool.query('UPDATE usuarios SET activo = 0 WHERE id = ? AND activo = 1', [id]);
  return resultado.affectedRows > 0;
}

module.exports = { findByEmail, findById, findAll, create, desactivar };
