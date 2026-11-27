// Repositorio de sesiones (tokens de renovación). Solo guarda el hash del token.
const { pool } = require('../config/db');

async function crear({ usuarioId, familia, tokenHash, expiraEn }) {
  await pool.query(
    'INSERT INTO sesiones (usuario_id, familia, token_hash, expira_en) VALUES (?, ?, ?, ?)',
    [usuarioId, familia, tokenHash, expiraEn],
  );
}

async function buscarPorHash(tokenHash) {
  const [filas] = await pool.query(
    'SELECT id, usuario_id, familia, expira_en, revocada FROM sesiones WHERE token_hash = ?',
    [tokenHash],
  );
  return filas[0] || null;
}

/** Marca como usada una sesión. Devuelve false si otra petición ya la había rotado (carrera). */
async function revocar(id) {
  const [resultado] = await pool.query('UPDATE sesiones SET revocada = 1 WHERE id = ? AND revocada = 0', [id]);
  return resultado.affectedRows > 0;
}

async function revocarFamilia(familia) {
  await pool.query('UPDATE sesiones SET revocada = 1 WHERE familia = ?', [familia]);
}

async function revocarDeUsuario(usuarioId) {
  await pool.query('UPDATE sesiones SET revocada = 1 WHERE usuario_id = ?', [usuarioId]);
}

module.exports = { crear, buscarPorHash, revocar, revocarFamilia, revocarDeUsuario };
