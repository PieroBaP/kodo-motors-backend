// Modelo de cotización: el precio de un auto del catálogo para un cliente, válido por unos días.
const { hoyISO, sumarDias } = require('../utils/fechas');

const FORMAS_PAGO = Object.freeze(['contado', 'credito', 'leasing']);
const ESTADOS = Object.freeze(['vigente', 'aceptada', 'rechazada']);
// Solo una cotización vigente cambia de estado; aceptada y rechazada son finales
const TRANSICIONES = Object.freeze({ vigente: ['aceptada', 'rechazada'] });

const DESCUENTO_MAXIMO = 10; // % que el asesor puede dar sin aprobación de gerencia
const DIAS_VALIDEZ = 15;

const CAMPOS_CREAR = ['contacto_id', 'catalogo_id', 'descuento_pct', 'forma_pago'];
const CAMPOS_EDITAR = ['descuento_pct', 'forma_pago'];

const validaHasta = (fechaEmision) => sumarDias(fechaEmision, DIAS_VALIDEZ);
const estaVencida = (fila, hoy = hoyISO()) => fila.estado === 'vigente' && hoy > validaHasta(fila.fecha_emision);

/** Precio con descuento, calculado en céntimos para no arrastrar errores de decimales. */
const precioFinal = (precioLista, descuentoPct) =>
  Math.round(Math.round(precioLista * 100) * (100 - descuentoPct) / 100) / 100;

function aRespuesta(fila) {
  if (!fila) return null;
  return {
    id: fila.id,
    contacto_id: fila.contacto_id,
    cliente_nombre: fila.cliente_nombre ?? null,
    catalogo_id: fila.catalogo_id,
    vehiculo: fila.modelo ? `${fila.modelo} ${fila.version} ${fila.anio}` : null,
    precio_lista: fila.precio_lista,
    descuento_pct: fila.descuento_pct,
    precio_final: precioFinal(fila.precio_lista, fila.descuento_pct),
    forma_pago: fila.forma_pago,
    fecha_emision: fila.fecha_emision,
    valida_hasta: validaHasta(fila.fecha_emision),
    vencida: estaVencida(fila),
    estado: fila.estado,
  };
}

module.exports = {
  FORMAS_PAGO, ESTADOS, TRANSICIONES, DESCUENTO_MAXIMO, DIAS_VALIDEZ, CAMPOS_CREAR, CAMPOS_EDITAR,
  validaHasta, estaVencida, precioFinal, aRespuesta,
};
