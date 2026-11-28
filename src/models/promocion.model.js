// Modelo de promoción: un código de descuento para un servicio (o para todos) entre dos fechas.
const { hoyISO } = require('../utils/fechas');

// Solo letras y números en mayúsculas: el cliente lo dicta por teléfono o lo escribe en el portal
const FORMATO_CODIGO = /^[A-Z0-9]{3,20}$/;
const DESCUENTO_MINIMO = 1;
const DESCUENTO_MAXIMO = 100;

const CAMPOS_CREAR = ['codigo', 'descripcion', 'servicio_id', 'descuento_pct', 'fecha_inicio', 'fecha_fin'];
// El código no se edita: es lo que el cliente ya recibió
const CAMPOS_EDITAR = CAMPOS_CREAR.filter((c) => c !== 'codigo');

/** Vigente = activa y hoy está entre las dos fechas (inclusive). */
const estaVigente = (fila, hoy = hoyISO()) =>
  Boolean(fila.activa) && fila.fecha_inicio <= hoy && hoy <= fila.fecha_fin;

function aRespuesta(fila) {
  if (!fila) return null;
  return {
    id: fila.id,
    codigo: fila.codigo,
    descripcion: fila.descripcion,
    servicio_id: fila.servicio_id ?? null,
    servicio_nombre: fila.servicio_nombre ?? null,
    descuento_pct: fila.descuento_pct,
    fecha_inicio: fila.fecha_inicio,
    fecha_fin: fila.fecha_fin,
    activa: Boolean(fila.activa),
    vigente: estaVigente(fila),
  };
}

module.exports = {
  FORMATO_CODIGO, DESCUENTO_MINIMO, DESCUENTO_MAXIMO, CAMPOS_CREAR, CAMPOS_EDITAR, estaVigente, aRespuesta,
};
