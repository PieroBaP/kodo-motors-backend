// Satisfacción para la portada del portal: el promedio y cuántos recomiendan, sin datos de ninguna encuesta.
const repositorio = require('../repositories/satisfaccion.repository');

const unDecimal = (n) => Math.round(n * 10) / 10;

async function resumenPublico() {
  const { total, promedio, recomendarian } = await repositorio.resumen();
  if (!total) return { total: 0, promedio: null, recomendarian_pct: null };
  return {
    total,
    promedio: unDecimal(promedio),
    recomendarian_pct: Math.round(recomendarian * 100),
  };
}

module.exports = { resumenPublico };
