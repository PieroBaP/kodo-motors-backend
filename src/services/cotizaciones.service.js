// Reglas de negocio de cotizaciones.
const repositorio = require('../repositories/cotizaciones.repository');
const clientesRepositorio = require('../repositories/clientes.repository');
const catalogoRepositorio = require('../repositories/catalogo.repository');
const { aRespuesta, estaVencida, validaHasta, TRANSICIONES } = require('../models/cotizacion.model');
const { verificarTransicion } = require('../utils/estados');
const { NotFoundError, ConflictError, BadRequestError } = require('../middlewares/errors/AppError');

async function listar(filtros = {}) {
  return (await repositorio.listar(filtros)).map(aRespuesta);
}

async function buscarFila(id) {
  const cotizacion = await repositorio.buscarPorId(id);
  if (!cotizacion) throw new NotFoundError(`No existe una cotización con id ${id}`);
  return cotizacion;
}

async function buscarPorId(id) {
  return aRespuesta(await buscarFila(id));
}

async function autoDisponible(catalogoId) {
  const auto = await catalogoRepositorio.findById(catalogoId);
  if (!auto) throw new NotFoundError(`El auto con id ${catalogoId} no existe en el catálogo o está inactivo`);
  if (Number(auto.stock) <= 0) {
    throw new ConflictError(`El ${auto.modelo} ${auto.version} no tiene stock: no se puede cotizar ni vender`);
  }
  return auto;
}

function verificarEditable(cotizacion) {
  if (cotizacion.estado !== 'vigente') {
    throw new ConflictError(`La cotización está ${cotizacion.estado} y ya no se puede modificar`);
  }
  if (estaVencida(cotizacion)) {
    throw new ConflictError(`La cotización venció el ${validaHasta(cotizacion.fecha_emision)}: emite una nueva`);
  }
}

async function crear({ contacto_id, catalogo_id, descuento_pct = 0, forma_pago }) {
  if (!(await clientesRepositorio.buscarPorId(contacto_id))) {
    throw new NotFoundError(`El cliente con id ${contacto_id} no existe`);
  }
  const auto = await autoDisponible(catalogo_id);

  // Una sola cotización vigente por cliente y auto: evita dos precios distintos para lo mismo
  const repetida = (await repositorio.vigentesDe(contacto_id, catalogo_id)).find((c) => !estaVencida(c));
  if (repetida) {
    throw new ConflictError(`El cliente ya tiene la cotización ${repetida.id} vigente para este auto`);
  }

  // REGLA: el precio sale del catálogo, nunca del cliente
  const id = await repositorio.crear({
    contacto_id, catalogo_id, precio_lista: auto.precioUsd, descuento_pct, forma_pago,
  });
  return buscarPorId(id);
}

async function actualizar(id, cambios) {
  if (Object.keys(cambios).length === 0) throw new BadRequestError('Envía al menos un campo para actualizar');
  const actual = await buscarFila(id);
  verificarEditable(actual);
  await repositorio.actualizar(id, { ...actual, ...cambios });
  return buscarPorId(id);
}

async function cambiarEstado(id, estado) {
  const actual = await buscarFila(id);
  verificarTransicion(TRANSICIONES, actual.estado, estado, 'La cotización');
  if (estado === 'aceptada') {
    verificarEditable(actual);
    await autoDisponible(actual.catalogo_id);
  }
  if (!(await repositorio.cambiarEstado(id, actual.estado, estado))) {
    throw new ConflictError('La cotización cambió mientras se procesaba: vuelve a consultarla');
  }
  return buscarPorId(id);
}

module.exports = { listar, buscarPorId, crear, actualizar, cambiarEstado };
