// Reglas de los repuestos usados en una orden: mueven stock y recalculan el costo en la misma transacción.
// Orden de bloqueo fijo (orden → repuesto) para que dos operaciones no se esperen en círculo.
const { conTransaccion } = require('../config/db');
const ordenesRepositorio = require('../repositories/ordenes.repository');
const repositorio = require('../repositories/orden-repuestos.repository');
const { detalle } = require('./ordenes.service');
const { ESTADOS_CON_REPUESTOS, calcularCosto, aCentimos } = require('../models/orden.model');
const { NotFoundError, ConflictError } = require('../middlewares/errors/AppError');

async function bloquearOrdenEditable(ordenId, db) {
  const orden = await ordenesRepositorio.bloquear(ordenId, db);
  if (!orden) throw new NotFoundError(`No existe una orden con id ${ordenId}`);
  if (!ESTADOS_CON_REPUESTOS.includes(orden.estado)) {
    throw new ConflictError(`La orden está ${orden.estado}: ya no se le agregan ni quitan repuestos`);
  }
  return orden;
}

async function recalcularCosto(orden, db) {
  const costo = calcularCosto({
    precioServicio: orden.precio_servicio,
    descuento: orden.descuento,
    totalRepuestos: await repositorio.totalDeOrden(orden.id, db),
  });
  await ordenesRepositorio.actualizarCosto(orden.id, costo, db);
  return costo;
}

async function listar(ordenId) {
  return (await detalle(ordenId)).repuestos;
}

/** Usa repuestos del almacén en la orden. Si no alcanza el stock: 409 y no se descuenta nada. */
async function agregar(ordenId, { repuesto_id, cantidad }) {
  await conTransaccion(async (db) => {
    const orden = await bloquearOrdenEditable(ordenId, db);
    const repuesto = await repositorio.bloquearRepuesto(repuesto_id, db);
    if (!repuesto || !repuesto.activo) throw new NotFoundError(`No existe un repuesto activo con id ${repuesto_id}`);

    const modelo = await ordenesRepositorio.modeloDelVehiculo(orden.vehiculo_id, db);
    if (repuesto.modelo_compatible !== 'Todos' && repuesto.modelo_compatible !== modelo) {
      throw new ConflictError(`${repuesto.nombre} (${repuesto.codigo}) es para ${repuesto.modelo_compatible}, no para ${modelo}`);
    }
    if (repuesto.stock < cantidad || !(await repositorio.descontarStock(repuesto.id, cantidad, db))) {
      throw new ConflictError(`Stock insuficiente de ${repuesto.nombre} (${repuesto.codigo}): quedan ${repuesto.stock}`);
    }

    await repositorio.agregarLinea({ ordenId, repuestoId: repuesto.id, cantidad, precioUnitario: repuesto.precio }, db);
    await recalcularCosto(orden, db);
  });
  return detalle(ordenId);
}

/** Devuelve el repuesto al almacén. No se permite si la orden quedaría con más pagado que su costo. */
async function quitar(ordenId, repuestoId) {
  await conTransaccion(async (db) => {
    const orden = await bloquearOrdenEditable(ordenId, db);
    const linea = await repositorio.bloquearLinea(ordenId, repuestoId, db);
    if (!linea) throw new NotFoundError(`La orden ${ordenId} no tiene el repuesto ${repuestoId}`);

    await repositorio.bloquearRepuesto(repuestoId, db);
    await repositorio.devolverStock(repuestoId, linea.cantidad, db);
    await repositorio.quitarLinea(ordenId, repuestoId, db);
    const costo = await recalcularCosto(orden, db);

    const pagado = await ordenesRepositorio.sumarPagosAprobados(ordenId, db);
    if (aCentimos(costo) < aCentimos(pagado)) {
      throw new ConflictError('Sin ese repuesto la orden quedaría pagada de más: reembolsa primero un pago');
    }
  });
  return detalle(ordenId);
}

module.exports = { listar, agregar, quitar };
