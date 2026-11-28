// Modelo de pago de una orden de servicio.

const METODOS_PAGO = Object.freeze(['tarjeta', 'yape', 'plin', 'transferencia', 'efectivo']);

// Al registrar: "aprobado" (lo confirmó la caja) o "pendiente" (p. ej. una transferencia por verificar)
const ESTADOS_AL_REGISTRAR = Object.freeze(['aprobado', 'pendiente']);

// Cambios permitidos. Un pago rechazado o reembolsado ya no cambia
const TRANSICIONES_PAGO = Object.freeze({
  pendiente: ['aprobado', 'rechazado'],
  aprobado: ['reembolsado'],
  rechazado: [],
  reembolsado: [],
});

// Código de operación del banco o billetera: letras, números y guiones
const FORMATO_CODIGO_OPERACION = /^[A-Z0-9-]{4,30}$/;
const MONTO_MAXIMO = 999999.99; // DECIMAL(8,2)

const CAMPOS_REGISTRAR = Object.freeze(['monto', 'metodo', 'codigo_operacion', 'estado']);

function aRespuesta(fila) {
  if (!fila) return null;
  return {
    id: fila.id,
    orden_id: fila.orden_id,
    monto: Number(fila.monto),
    metodo: fila.metodo,
    codigo_operacion: fila.codigo_operacion ?? null,
    estado: fila.estado,
    fecha_pago: fila.fecha_pago,
  };
}

module.exports = {
  METODOS_PAGO,
  ESTADOS_AL_REGISTRAR,
  TRANSICIONES_PAGO,
  FORMATO_CODIGO_OPERACION,
  MONTO_MAXIMO,
  CAMPOS_REGISTRAR,
  aRespuesta,
};
