// Reglas de negocio de recordatorios.
const repositorio = require('../repositories/recordatorios.repository');
const vehiculosRepositorio = require('../repositories/vehiculos.repository');
const clientesRepositorio = require('../repositories/clientes.repository');
const serviciosRepositorio = require('../repositories/servicios.repository');
const { aRespuesta, TRANSICIONES } = require('../models/recordatorio.model');
const { verificarTransicion } = require('../utils/estados');
const { hoyISO } = require('../utils/fechas');
const { NotFoundError, ConflictError, BadRequestError } = require('../middlewares/errors/AppError');

async function listar(filtros = {}) {
  return (await repositorio.listar(filtros)).map(aRespuesta);
}

async function buscarFila(id) {
  const recordatorio = await repositorio.buscarPorId(id);
  if (!recordatorio) throw new NotFoundError(`No existe un recordatorio con id ${id}`);
  return recordatorio;
}

async function buscarPorId(id) {
  return aRespuesta(await buscarFila(id));
}

function verificarFecha(fecha) {
  if (fecha < hoyISO()) throw new BadRequestError(`La fecha programada (${fecha}) ya pasó`);
}

/** REGLA: solo se avisa por un canal que el cliente puede recibir. */
async function verificarCanal(vehiculoId, canal) {
  const vehiculo = await vehiculosRepositorio.buscarPorId(vehiculoId);
  if (!vehiculo) throw new NotFoundError(`El vehículo con id ${vehiculoId} no existe o está dado de baja`);
  const cliente = await clientesRepositorio.buscarPorId(vehiculo.contacto_id);
  if (!cliente) throw new ConflictError(`El dueño del vehículo ${vehiculo.placa} está dado de baja`);

  if (canal === 'whatsapp' && !cliente.acepta_whatsapp) {
    throw new ConflictError(`${cliente.nombre} no acepta mensajes por WhatsApp: usa llamada o email`);
  }
  if (canal === 'email' && !cliente.email) {
    throw new ConflictError(`${cliente.nombre} no tiene email registrado: usa WhatsApp o llamada`);
  }
}

async function crear(datos) {
  verificarFecha(datos.fecha_programada);
  if (!(await serviciosRepositorio.buscarPorId(datos.servicio_id))) {
    throw new NotFoundError(`El servicio con id ${datos.servicio_id} no existe o está inactivo`);
  }
  await verificarCanal(datos.vehiculo_id, datos.canal);

  // REGLA: no se avisa dos veces lo mismo
  const repetido = await repositorio.buscarPendiente(datos.vehiculo_id, datos.servicio_id);
  if (repetido) {
    throw new ConflictError(`Ya hay un recordatorio pendiente (id ${repetido.id}) para ese vehículo y servicio`);
  }
  const id = await repositorio.crear(datos);
  return buscarPorId(id);
}

async function actualizar(id, cambios) {
  if (Object.keys(cambios).length === 0) throw new BadRequestError('Envía al menos un campo para actualizar');
  const actual = await buscarFila(id);
  if (actual.estado !== 'pendiente') {
    throw new ConflictError(`El recordatorio está ${actual.estado}: solo se edita mientras está pendiente`);
  }
  if (cambios.fecha_programada !== undefined) verificarFecha(cambios.fecha_programada);
  if (cambios.canal !== undefined) await verificarCanal(actual.vehiculo_id, cambios.canal);
  await repositorio.actualizar(id, { ...actual, ...cambios });
  return buscarPorId(id);
}

async function cambiarEstado(id, estado) {
  const actual = await buscarFila(id);
  verificarTransicion(TRANSICIONES, actual.estado, estado, 'El recordatorio');
  if (!(await repositorio.cambiarEstado(id, actual.estado, estado))) {
    throw new ConflictError('El recordatorio cambió mientras se procesaba: vuelve a consultarlo');
  }
  return buscarPorId(id);
}

module.exports = { listar, buscarPorId, crear, actualizar, cambiarEstado };
