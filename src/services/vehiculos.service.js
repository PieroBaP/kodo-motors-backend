// Reglas de negocio de vehículos y su historial.
const repositorio = require('../repositories/vehiculos.repository');
const clientesRepositorio = require('../repositories/clientes.repository');
const historialRepositorio = require('../repositories/historial.repository');
const { aRespuesta } = require('../models/vehiculo.model');
const { aRespuesta: clienteARespuesta } = require('../models/cliente.model');
const { NotFoundError, ConflictError, BadRequestError } = require('../middlewares/errors/AppError');

async function listar({ placa, contacto_id, modelo, incluirInactivos } = {}) {
  return (await repositorio.listar({ placa, contacto_id, modelo, incluirInactivos })).map(aRespuesta);
}

async function buscarPorId(id) {
  const vehiculo = await repositorio.buscarPorId(id);
  if (!vehiculo) throw new NotFoundError(`No existe un vehículo con id ${id}`);
  return aRespuesta(vehiculo);
}

async function verificarPlacaLibre(placa, idActual = null) {
  const otro = await repositorio.buscarPorPlaca(placa);
  if (!otro || otro.id === idActual) return;
  throw new ConflictError(
    otro.activo
      ? `Ya existe un vehículo con la placa ${placa}`
      : `La placa ${placa} pertenece a un vehículo dado de baja (id ${otro.id})`,
  );
}

async function verificarClienteActivo(contactoId) {
  if (!(await clientesRepositorio.buscarPorId(contactoId))) {
    throw new NotFoundError(`El cliente con id ${contactoId} no existe`);
  }
}

async function crear({ placa, modelo, anio, color = null, kilometraje = 0, contacto_id }) {
  await verificarClienteActivo(contacto_id);
  await verificarPlacaLibre(placa);
  const id = await repositorio.crear({ placa, modelo, anio, color, kilometraje, contacto_id });
  return buscarPorId(id);
}

async function actualizar(id, cambios) {
  if (Object.keys(cambios).length === 0) throw new BadRequestError('Envía al menos un campo para actualizar');
  const actual = await buscarPorId(id);

  // El odómetro solo avanza: un kilometraje menor suele ser un error de tipeo o una adulteración
  if (cambios.kilometraje !== undefined && cambios.kilometraje < actual.kilometraje) {
    throw new ConflictError(`El kilometraje no puede bajar: el registrado es ${actual.kilometraje} km`);
  }
  if (cambios.placa !== undefined) await verificarPlacaLibre(cambios.placa, id);
  if (cambios.contacto_id !== undefined) await verificarClienteActivo(cambios.contacto_id);

  await repositorio.actualizar(id, { ...actual, ...cambios });
  return buscarPorId(id);
}

async function darDeBaja(id) {
  await buscarPorId(id);
  const { citas, ordenes } = await repositorio.contarPendientes(id);
  if (citas > 0 || ordenes > 0) {
    throw new ConflictError(
      `No se puede dar de baja el vehículo: tiene ${citas} cita(s) vigente(s) y ${ordenes} orden(es) sin entregar`,
    );
  }
  await repositorio.darDeBaja(id);
}

/** Todo lo que pasó con un vehículo. Incluye vehículos dados de baja: el historial no se borra. */
async function historial(id) {
  const vehiculo = await repositorio.buscarPorId(id, { incluirInactivos: true });
  if (!vehiculo) throw new NotFoundError(`No existe un vehículo con id ${id}`);

  const [cliente, reservas, ordenes] = await Promise.all([
    clientesRepositorio.buscarPorId(vehiculo.contacto_id, { incluirInactivos: true }),
    historialRepositorio.reservasDeVehiculo(id),
    historialRepositorio.ordenesDeVehiculo(id),
  ]);
  const idsOrdenes = ordenes.map((o) => o.id);
  const [pagos, encuestas] = await Promise.all([
    historialRepositorio.pagosDeOrdenes(idsOrdenes),
    historialRepositorio.encuestasDeOrdenes(idsOrdenes),
  ]);

  const ordenesCompletas = ordenes.map((orden) => {
    const pagosOrden = pagos.filter((p) => p.orden_id === orden.id);
    const pagado = pagosOrden.filter((p) => p.estado === 'aprobado').reduce((suma, p) => suma + Number(p.monto), 0);
    return {
      ...orden,
      pagos: pagosOrden,
      saldo: Math.round((Number(orden.costo) - pagado) * 100) / 100,
      encuesta: encuestas.find((e) => e.orden_id === orden.id) || null,
    };
  });

  const puntuaciones = encuestas.map((e) => e.puntuacion);
  return {
    vehiculo: aRespuesta(vehiculo),
    cliente: clienteARespuesta(cliente),
    resumen: {
      citas: reservas.length,
      ordenes: ordenes.length,
      total_pagado: Math.round(pagos.filter((p) => p.estado === 'aprobado').reduce((s, p) => s + Number(p.monto), 0) * 100) / 100,
      saldo_pendiente: Math.round(ordenesCompletas.reduce((s, o) => s + Math.max(o.saldo, 0), 0) * 100) / 100,
      puntuacion_promedio: puntuaciones.length
        ? Math.round((puntuaciones.reduce((a, b) => a + b, 0) / puntuaciones.length) * 10) / 10
        : null,
    },
    reservas,
    ordenes: ordenesCompletas,
  };
}

module.exports = { listar, buscarPorId, crear, actualizar, darDeBaja, historial };
