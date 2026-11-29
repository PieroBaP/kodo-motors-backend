// Resumen público de satisfacción: solo números agregados, nunca comentarios ni órdenes.
const { pool } = require('../config/db');

async function resumen() {
  const [filas] = await pool.query(
    `SELECT COUNT(*) AS total, AVG(puntuacion) AS promedio, AVG(recomendaria) AS recomendarian
     FROM encuestas
     WHERE activo = 1`,
  );
  const { total, promedio, recomendarian } = filas[0];
  return { total: Number(total), promedio: promedio === null ? null : Number(promedio), recomendarian: recomendarian === null ? null : Number(recomendarian) };
}

module.exports = { resumen };
