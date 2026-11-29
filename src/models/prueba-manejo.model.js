// Modelo de prueba de manejo: un cliente maneja un auto del catálogo en una sede, en fecha y hora fijas.

const ESTADOS = Object.freeze(['solicitada', 'confirmada', 'realizada', 'cancelada']);
const TRANSICIONES = Object.freeze({
  solicitada: ['confirmada', 'cancelada'],
  confirmada: ['realizada', 'cancelada'],
});
const ESTADOS_ACTIVOS = Object.freeze(['solicitada', 'confirmada']);

// Licencia de conducir peruana: una letra y ocho dígitos (Q12345678)
const FORMATO_LICENCIA = /^[A-Z]\d{8}$/;
const DURACION_MIN = 60; // la prueba dura una hora y debe terminar antes del cierre de la sede
const DIAS_MAXIMOS_ANTICIPACION = 30;

const CAMPOS_CREAR = ['catalogo_id', 'sede_id', 'contacto_id', 'fecha', 'hora', 'licencia'];
const CAMPOS_REPROGRAMAR = ['fecha', 'hora'];

function aRespuesta(fila) {
  if (!fila) return null;
  return {
    id: fila.id,
    catalogo_id: fila.catalogo_id,
    vehiculo: fila.modelo ? `${fila.modelo} ${fila.version} ${fila.anio}` : null,
    sede_id: fila.sede_id,
    sede_nombre: fila.sede_nombre ?? null,
    contacto_id: fila.contacto_id,
    cliente_nombre: fila.cliente_nombre ?? null,
    fecha: fila.fecha,
    hora: fila.hora,
    licencia: fila.licencia,
    estado: fila.estado,
  };
}

module.exports = {
  ESTADOS, TRANSICIONES, ESTADOS_ACTIVOS, FORMATO_LICENCIA, DURACION_MIN, DIAS_MAXIMOS_ANTICIPACION,
  CAMPOS_CREAR, CAMPOS_REPROGRAMAR, aRespuesta,
};
