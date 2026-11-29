// Reglas de negocio de las órdenes de servicio: apertura, edición y avance por el tablero.
const { conTransaccion } = require('../config/db');
const repositorio = require('../repositories/ordenes.repository');
const ordenRepuestosRepositorio = require('../repositories/orden-repuestos.repository');
const pagosRepositorio = require('../repositories/pagos.repository');
const {
  siguienteEstado, calcularCosto, descuentoDe, aCentimos, redondear, aRespuesta, aSeguimiento,
} = require('../models/orden.model');
const { aRespuesta: pagoARespuesta } = require('../models/pago.model');
const { NotFoundError, ConflictError, BadRequestError } = require('../middlewares/errors/AppError');

async function listar(filtros = {}) {
  return (await repositorio.listar(filtros)).map(aRespuesta);
}

/** La orden con sus repuestos y pagos. */
async function detalle(id) {
  const orden = await repositorio.buscarPorId(id);
  if (!orden) throw new NotFoundError(`No existe una orden con id ${id}`);
  const [repuestos, pagos] = await Promise.all([
    ordenRepuestosRepositorio.listarDeOrden(id),
    pagosRepositorio.listarDeOrden(id),
  ]);
  return {
    ...aRespuesta(orden),
    repuestos: repuestos.map((r) => ({ ...r, precio_unitario: Number(r.precio_unitario), subtotal: Number(r.subtotal) })),
    pagos: pagos.map(pagoARespuesta),
  };
}

async function seguimientoPorPlaca(placa) {
  const orden = await repositorio.buscarUltimaPorPlaca(placa);
  if (!orden) throw new NotFoundError(`No hay órdenes registradas para la placa ${placa}`);
  return aSeguimiento(orden);
}

/** Si la orden nace de una cita, toma vehículo, sede y servicio de la reserva (y deben coincidir si se envían). */
async function datosDeReserva(reservaId, enviados, db) {
  const reserva = await repositorio.bloquearReserva(reservaId, db);
  if (!reserva) throw new NotFoundError(`No existe una reserva con id ${reservaId}`);
  if (reserva.estado !== 'confirmada') {
    throw new ConflictError(`La reserva ${reservaId} está ${reserva.estado}: solo una reserva confirmada abre una orden`);
  }
  for (const campo of ['vehiculo_id', 'sede_id', 'servicio_id']) {
    if (enviados[campo] !== undefined && enviados[campo] !== reserva[campo]) {
      throw new ConflictError(`${campo} no coincide con la reserva ${reservaId} (${reserva[campo]})`);
    }
  }
  return { vehiculo_id: reserva.vehiculo_id, sede_id: reserva.sede_id, servicio_id: reserva.servicio_id };
}

async function descuentoDePromocion(codigo, servicio, db) {
  if (!codigo) return { promocion_id: null, descuento: 0 };
  const promo = await repositorio.buscarPromocion(codigo, db);
  if (!promo) throw new NotFoundError(`No existe la promoción ${codigo}`);
  if (!promo.activa || !promo.vigente) throw new ConflictError(`La promoción ${codigo} no está vigente`);
  if (promo.servicio_id !== null && promo.servicio_id !== servicio.id) {
    throw new ConflictError(`La promoción ${codigo} no aplica a este servicio`);
  }
  return { promocion_id: promo.id, descuento: descuentoDe(servicio.precio, promo.descuento_pct) };
}

/**
 * Abre una orden. Todo en una transacción: si algo falla, ni la orden se crea ni la reserva cambia.
 * Regla de kilometraje: el auto entra con igual o más km que los registrados, y el vehículo se actualiza.
 */
async function crear(datos) {
  const id = await conTransaccion(async (db) => {
    const origen = datos.reserva_id
      ? await datosDeReserva(datos.reserva_id, datos, db)
      : { vehiculo_id: datos.vehiculo_id, sede_id: datos.sede_id, servicio_id: datos.servicio_id };

    const vehiculo = await repositorio.bloquearVehiculo(origen.vehiculo_id, db);
    if (!vehiculo) throw new NotFoundError(`No existe un vehículo activo con id ${origen.vehiculo_id}`);
    if (!(await repositorio.buscarSedeActiva(origen.sede_id, db))) {
      throw new NotFoundError(`No existe una sede activa con id ${origen.sede_id}`);
    }
    const servicio = await repositorio.buscarServicioActivo(origen.servicio_id, db);
    if (!servicio) throw new NotFoundError(`No existe un servicio activo con id ${origen.servicio_id}`);

    if ((await repositorio.contarAbiertasDeVehiculo(vehiculo.id, db)) > 0) {
      throw new ConflictError('El vehículo ya tiene una orden abierta: entrégala antes de abrir otra');
    }
    if (datos.km_ingreso < vehiculo.kilometraje) {
      throw new ConflictError(`km_ingreso no puede ser menor que el kilometraje registrado (${vehiculo.kilometraje} km)`);
    }

    const { promocion_id, descuento } = await descuentoDePromocion(datos.codigo_promocion, servicio, db);
    const precio_servicio = Number(servicio.precio);
    const nuevaId = await repositorio.crear({
      ...origen,
      reserva_id: datos.reserva_id ?? null,
      promocion_id,
      tecnico: datos.tecnico,
      km_ingreso: datos.km_ingreso,
      diagnostico: datos.diagnostico ?? null,
      precio_servicio,
      descuento,
      costo: calcularCosto({ precioServicio: precio_servicio, descuento, totalRepuestos: 0 }),
    }, db);

    if (datos.reserva_id) await repositorio.marcarReservaAtendida(datos.reserva_id, db);
    await repositorio.actualizarKilometraje(vehiculo.id, datos.km_ingreso, db);
    return nuevaId;
  });
  return detalle(id);
}

async function actualizar(id, cambios) {
  if (Object.keys(cambios).length === 0) throw new BadRequestError('Envía al menos un campo para actualizar');
  const actual = await detalle(id);
  if (actual.estado === 'entregado') throw new ConflictError('La orden ya fue entregada: no se puede editar');
  await repositorio.actualizar(id, { tecnico: actual.tecnico, diagnostico: actual.diagnostico, ...cambios });
  return detalle(id);
}

/** Avanza una etapa del tablero. Para entregar, la orden debe estar pagada por completo. */
async function cambiarEstado(id, estado) {
  await conTransaccion(async (db) => {
    const orden = await repositorio.bloquear(id, db);
    if (!orden) throw new NotFoundError(`No existe una orden con id ${id}`);
    if (orden.estado === estado) throw new ConflictError(`La orden ya está en ${estado}`);

    const esperado = siguienteEstado(orden.estado);
    if (!esperado) throw new ConflictError('La orden ya fue entregada: su estado no cambia');
    if (estado !== esperado) {
      throw new ConflictError(`De ${orden.estado} solo se puede pasar a ${esperado} (sin saltos ni retrocesos)`);
    }

    if (estado === 'entregado') {
      const saldo = aCentimos(orden.costo) - aCentimos(await repositorio.sumarPagosAprobados(id, db));
      if (saldo > 0) throw new ConflictError(`No se entrega con saldo pendiente: faltan S/ ${redondear(saldo / 100).toFixed(2)}`);
    }
    await repositorio.cambiarEstado(id, estado, db);
  });
  return detalle(id);
}

module.exports = { listar, detalle, seguimientoPorPlaca, crear, actualizar, cambiarEstado };
