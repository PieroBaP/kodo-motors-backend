// Repositorio de pruebas de manejo: único lugar con SQL de la tabla pruebas_manejo.
const { pool } = require('../config/db');

const SELECT_PRUEBA = `
  SELECT p.id, p.catalogo_id, ca.modelo, ca.version, ca.anio, p.sede_id, s.nombre AS sede_nombre,
         p.contacto_id, ct.nombre AS cliente_nombre,
         DATE_FORMAT(p.fecha, '%Y-%m-%d') AS fecha, TIME_FORMAT(p.hora, '%H:%i') AS hora, p.licencia, p.estado
    FROM pruebas_manejo p
    JOIN catalogo ca ON ca.id = p.catalogo_id
    JOIN sedes s ON s.id = p.sede_id
    JOIN contactos ct ON ct.id = p.contacto_id`;

async function listar({ fecha, sede_id, estado, contacto_id } = {}) {
  const condiciones = [];
  const valores = [];
  for (const [columna, valor] of [['p.fecha', fecha], ['p.sede_id', sede_id], ['p.estado', estado], ['p.contacto_id', contacto_id]]) {
    if (valor) {
      condiciones.push(`${columna} = ?`);
      valores.push(valor);
    }
  }
  const donde = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const [filas] = await pool.query(`${SELECT_PRUEBA} ${donde} ORDER BY p.fecha, p.hora, p.id`, valores);
  return filas;
}

async function buscarPorId(id) {
  const [filas] = await pool.query(`${SELECT_PRUEBA} WHERE p.id = ?`, [id]);
  return filas[0] || null;
}

/**
 * Pruebas activas que chocan en el mismo horario: el mismo auto en la misma sede, o el mismo cliente.
 * excluirId: al reprogramar, la prueba no choca consigo misma.
 */
async function buscarChoques({ catalogo_id, sede_id, contacto_id, fecha, hora, excluirId = 0 }) {
  const [filas] = await pool.query(
    `SELECT id, catalogo_id, sede_id, contacto_id FROM pruebas_manejo
      WHERE fecha = ? AND hora = ? AND estado IN ('solicitada', 'confirmada') AND id <> ?
        AND ((catalogo_id = ? AND sede_id = ?) OR contacto_id = ?)`,
    [fecha, hora, excluirId, catalogo_id, sede_id, contacto_id],
  );
  return filas;
}

async function crear({ catalogo_id, sede_id, contacto_id, fecha, hora, licencia }) {
  const [resultado] = await pool.query(
    `INSERT INTO pruebas_manejo (catalogo_id, sede_id, contacto_id, fecha, hora, licencia)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [catalogo_id, sede_id, contacto_id, fecha, hora, licencia],
  );
  return resultado.insertId;
}

async function reprogramar(id, { fecha, hora }) {
  await pool.query(
    "UPDATE pruebas_manejo SET fecha = ?, hora = ? WHERE id = ? AND estado IN ('solicitada', 'confirmada')",
    [fecha, hora, id],
  );
}

async function cambiarEstado(id, estadoActual, estadoNuevo) {
  const [resultado] = await pool.query(
    'UPDATE pruebas_manejo SET estado = ? WHERE id = ? AND estado = ?',
    [estadoNuevo, id, estadoActual],
  );
  return resultado.affectedRows === 1;
}

module.exports = { listar, buscarPorId, buscarChoques, crear, reprogramar, cambiarEstado };
