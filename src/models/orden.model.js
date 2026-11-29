// Modelo de orden de servicio: etapas, cálculo del costo y forma de la respuesta.

// Las mismas cinco columnas del tablero Kanban del backoffice, en orden
const ESTADOS_ORDEN = Object.freeze(['recibido', 'diagnostico', 'en_proceso', 'listo', 'entregado']);

// Mientras el auto está en el taller se le pueden poner o quitar repuestos; en "listo" ya no
const ESTADOS_CON_REPUESTOS = Object.freeze(['recibido', 'diagnostico', 'en_proceso']);

const CAMPOS_CREAR = Object.freeze([
  'reserva_id', 'vehiculo_id', 'sede_id', 'servicio_id', 'tecnico', 'km_ingreso', 'diagnostico', 'codigo_promocion',
]);
const CAMPOS_EDITAR = Object.freeze(['tecnico', 'diagnostico']);

/** La orden avanza una etapa a la vez: sin saltos ni retrocesos. null = ya no hay siguiente. */
const siguienteEstado = (actual) => ESTADOS_ORDEN[ESTADOS_ORDEN.indexOf(actual) + 1] ?? null;

// El dinero se compara en céntimos enteros: 0.1 + 0.2 no es 0.3 en coma flotante
const aCentimos = (monto) => Math.round(Number(monto) * 100);
const redondear = (monto) => aCentimos(monto) / 100;

/** costo = precio del servicio − descuento de la promoción + repuestos usados */
const calcularCosto = ({ precioServicio, descuento, totalRepuestos }) =>
  redondear(Number(precioServicio) - Number(descuento) + Number(totalRepuestos));

const descuentoDe = (precio, porcentaje) => redondear((Number(precio) * Number(porcentaje)) / 100);

function aRespuesta(fila) {
  if (!fila) return null;
  const costo = Number(fila.costo);
  const pagado = Number(fila.pagado ?? 0);
  return {
    id: fila.id,
    vehiculo_id: fila.vehiculo_id,
    sede_id: fila.sede_id,
    servicio_id: fila.servicio_id,
    reserva_id: fila.reserva_id ?? null,
    tecnico: fila.tecnico,
    km_ingreso: fila.km_ingreso,
    diagnostico: fila.diagnostico ?? null,
    estado: fila.estado,
    fecha_ingreso: fila.fecha_ingreso,
    fecha_entrega: fila.fecha_entrega ?? null,
    precio_servicio: Number(fila.precio_servicio),
    promocion_codigo: fila.promocion_codigo ?? null,
    descuento: Number(fila.descuento),
    costo,
    pagado: redondear(pagado),
    saldo: redondear(costo - pagado),
    vehiculo_placa: fila.vehiculo_placa,
    vehiculo_modelo: fila.vehiculo_modelo,
    vehiculo_anio: fila.vehiculo_anio,
    vehiculo_color: fila.vehiculo_color ?? null,
    contacto_nombre: fila.contacto_nombre,
    contacto_telefono: fila.contacto_telefono,
    contacto_email: fila.contacto_email ?? null,
    sede_nombre: fila.sede_nombre,
    sede_distrito: fila.sede_distrito,
    servicio_nombre: fila.servicio_nombre,
    servicio_categoria: fila.servicio_categoria,
    servicio_precio: Number(fila.servicio_precio),
  };
}

/**
 * Vista pública para "Mi Vehículo" del portal (sin sesión): solo la etapa del auto.
 * Decisión: sin datos del cliente, costo, técnico ni diagnóstico; con la placa basta para consultar.
 */
function aSeguimiento(fila) {
  return {
    vehiculo_placa: fila.vehiculo_placa,
    vehiculo_modelo: fila.vehiculo_modelo,
    estado: fila.estado,
    etapa: ESTADOS_ORDEN.indexOf(fila.estado) + 1,
    total_etapas: ESTADOS_ORDEN.length,
    fecha_ingreso: fila.fecha_ingreso,
    fecha_entrega: fila.fecha_entrega ?? null,
    servicio_nombre: fila.servicio_nombre,
    sede_nombre: fila.sede_nombre,
    sede_distrito: fila.sede_distrito,
  };
}

module.exports = {
  ESTADOS_ORDEN,
  ESTADOS_CON_REPUESTOS,
  CAMPOS_CREAR,
  CAMPOS_EDITAR,
  siguienteEstado,
  aCentimos,
  redondear,
  calcularCosto,
  descuentoDe,
  aRespuesta,
  aSeguimiento,
};
