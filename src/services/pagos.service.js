// Reglas de los pagos de una orden. Invariante: lo aprobado nunca supera el costo de la orden.
const { conTransaccion } = require('../config/db');
const ordenesRepositorio = require('../repositories/ordenes.repository');
const repositorio = require('../repositories/pagos.repository');
const { aCentimos } = require('../models/orden.model');
const { TRANSICIONES_PAGO, aRespuesta } = require('../models/pago.model');
const { NotFoundError, ConflictError } = require('../middlewares/errors/AppError');

const soles = (centimos) => `S/ ${(centimos / 100).toFixed(2)}`;

async function bloquearOrden(ordenId, db) {
  const orden = await ordenesRepositorio.bloquear(ordenId, db);
  if (!orden) throw new NotFoundError(`No existe una orden con id ${ordenId}`);
  return orden;
}

/** Lanza 409 si aprobar `monto` haría que lo pagado supere el costo. */
async function verificarSaldo(orden, monto, db) {
  const saldo = aCentimos(orden.costo) - aCentimos(await ordenesRepositorio.sumarPagosAprobados(orden.id, db));
  if (aCentimos(monto) > saldo) {
    throw new ConflictError(`El pago (${soles(aCentimos(monto))}) supera el saldo de la orden (${soles(saldo)})`);
  }
}

async function listar(ordenId) {
  if (!(await ordenesRepositorio.buscarPorId(ordenId))) throw new NotFoundError(`No existe una orden con id ${ordenId}`);
  return (await repositorio.listarDeOrden(ordenId)).map(aRespuesta);
}

async function registrar(ordenId, { monto, metodo, codigo_operacion = null, estado = 'aprobado' }) {
  const id = await conTransaccion(async (db) => {
    const orden = await bloquearOrden(ordenId, db);
    if (orden.estado === 'entregado') throw new ConflictError('La orden ya fue entregada: no recibe más pagos');
    if (codigo_operacion && (await repositorio.existeCodigo(codigo_operacion, db))) {
      throw new ConflictError(`El código de operación ${codigo_operacion} ya fue registrado`);
    }
    if (estado === 'aprobado') await verificarSaldo(orden, monto, db);
    return repositorio.crear({ orden_id: ordenId, monto, metodo, codigo_operacion, estado }, db);
  });
  return aRespuesta(await repositorio.buscarPorId(id));
}

/** pendiente → aprobado | rechazado · aprobado → reembolsado (solo antes de entregar). */
async function cambiarEstado(ordenId, pagoId, estado) {
  await conTransaccion(async (db) => {
    const orden = await bloquearOrden(ordenId, db);
    const pago = await repositorio.bloquear(pagoId, ordenId, db);
    if (!pago) throw new NotFoundError(`La orden ${ordenId} no tiene un pago con id ${pagoId}`);

    if (!TRANSICIONES_PAGO[pago.estado].includes(estado)) {
      throw new ConflictError(`Un pago ${pago.estado} no puede pasar a ${estado}`);
    }
    if (estado === 'aprobado') await verificarSaldo(orden, pago.monto, db);
    if (estado === 'reembolsado' && orden.estado === 'entregado') {
      throw new ConflictError('La orden ya fue entregada: el reembolso se gestiona aparte');
    }
    await repositorio.cambiarEstado(pagoId, estado, db);
  });
  return aRespuesta(await repositorio.buscarPorId(pagoId));
}

module.exports = { listar, registrar, cambiarEstado };
