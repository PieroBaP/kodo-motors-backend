// Modelo de recordatorio: avisar al cliente que a su vehículo le toca un servicio.

const CANALES = Object.freeze(['whatsapp', 'llamada', 'email']);
const ESTADOS = Object.freeze(['pendiente', 'enviado', 'agendado', 'descartado']);
// pendiente → enviado → agendado (el cliente reservó). En cualquier punto se puede descartar.
const TRANSICIONES = Object.freeze({
  pendiente: ['enviado', 'descartado'],
  enviado: ['agendado', 'descartado'],
});
const NOTA_MAXIMA = 200;

const CAMPOS_CREAR = ['vehiculo_id', 'servicio_id', 'fecha_programada', 'canal', 'nota'];
const CAMPOS_EDITAR = ['fecha_programada', 'canal', 'nota'];

function aRespuesta(fila) {
  if (!fila) return null;
  return {
    id: fila.id,
    vehiculo_id: fila.vehiculo_id,
    placa: fila.placa ?? null,
    cliente_nombre: fila.cliente_nombre ?? null,
    servicio_id: fila.servicio_id,
    servicio_nombre: fila.servicio_nombre ?? null,
    fecha_programada: fila.fecha_programada,
    canal: fila.canal,
    estado: fila.estado,
    nota: fila.nota ?? null,
  };
}

module.exports = { CANALES, ESTADOS, TRANSICIONES, NOTA_MAXIMA, CAMPOS_CREAR, CAMPOS_EDITAR, aRespuesta };
