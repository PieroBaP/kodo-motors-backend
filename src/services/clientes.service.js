// Reglas de negocio de clientes.
const repositorio = require('../repositories/clientes.repository');
const vehiculosRepositorio = require('../repositories/vehiculos.repository');
const { aRespuesta } = require('../models/cliente.model');
const { NotFoundError, ConflictError, BadRequestError } = require('../middlewares/errors/AppError');

async function listar({ buscar, incluirInactivos } = {}) {
  return (await repositorio.listar({ buscar, incluirInactivos })).map(aRespuesta);
}

async function buscarPorId(id) {
  const cliente = await repositorio.buscarPorId(id);
  if (!cliente) throw new NotFoundError(`No existe un cliente con id ${id}`);
  return aRespuesta(cliente);
}

// El teléfono identifica al cliente (WhatsApp): único también frente a los dados de baja
async function verificarTelefonoLibre(telefono, idActual = null) {
  const otro = await repositorio.buscarPorTelefono(telefono);
  if (!otro || otro.id === idActual) return;
  throw new ConflictError(
    otro.activo
      ? `Ya existe un cliente con el teléfono ${telefono}`
      : `El teléfono ${telefono} pertenece a un cliente dado de baja (id ${otro.id})`,
  );
}

async function crear({ nombre, telefono, email = null, acepta_whatsapp = true }) {
  await verificarTelefonoLibre(telefono);
  const id = await repositorio.crear({ nombre, telefono, email, acepta_whatsapp });
  return buscarPorId(id);
}

async function actualizar(id, cambios) {
  if (Object.keys(cambios).length === 0) throw new BadRequestError('Envía al menos un campo para actualizar');
  const actual = await buscarPorId(id);
  const combinado = { ...actual, ...cambios };
  if (cambios.telefono !== undefined) await verificarTelefonoLibre(combinado.telefono, id);
  await repositorio.actualizar(id, combinado);
  return buscarPorId(id);
}

async function darDeBaja(id) {
  await buscarPorId(id);
  const vehiculos = await vehiculosRepositorio.contarActivosDeCliente(id);
  if (vehiculos > 0) {
    throw new ConflictError(`No se puede dar de baja al cliente: tiene ${vehiculos} vehículo(s) activo(s)`);
  }
  await repositorio.darDeBaja(id);
}

module.exports = { listar, buscarPorId, crear, actualizar, darDeBaja };
