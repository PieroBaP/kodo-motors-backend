// Reglas de negocio de promociones.
const repositorio = require('../repositories/promociones.repository');
const serviciosRepositorio = require('../repositories/servicios.repository');
const { aRespuesta } = require('../models/promocion.model');
const { hoyISO } = require('../utils/fechas');
const { NotFoundError, ConflictError, BadRequestError } = require('../middlewares/errors/AppError');

async function listar(filtros = {}) {
  return (await repositorio.listar(filtros)).map(aRespuesta);
}

async function buscarPorId(id) {
  const promocion = await repositorio.buscarPorId(id);
  if (!promocion) throw new NotFoundError(`No existe una promoción activa con id ${id}`);
  return aRespuesta(promocion);
}

async function verificarCodigoLibre(codigo) {
  const otra = await repositorio.buscarPorCodigo(codigo);
  if (!otra) return;
  throw new ConflictError(
    otra.activa
      ? `Ya existe una promoción con el código ${codigo}`
      : `El código ${codigo} pertenece a una promoción desactivada (id ${otra.id})`,
  );
}

// null = la promoción vale para todos los servicios
async function verificarServicio(servicioId) {
  if (servicioId == null) return;
  if (!(await serviciosRepositorio.buscarPorId(servicioId))) {
    throw new NotFoundError(`El servicio con id ${servicioId} no existe o está inactivo`);
  }
}

/** REGLA: la promoción no puede terminar antes de empezar, ni haber terminado ya. */
function verificarFechas({ fecha_inicio, fecha_fin }) {
  if (fecha_fin < fecha_inicio) {
    throw new BadRequestError(`La fecha de fin (${fecha_fin}) no puede ser anterior a la de inicio (${fecha_inicio})`);
  }
  if (fecha_fin < hoyISO()) {
    throw new BadRequestError(`La fecha de fin (${fecha_fin}) ya pasó: la promoción nacería vencida`);
  }
}

async function crear(datos) {
  verificarFechas(datos);
  await verificarServicio(datos.servicio_id);
  await verificarCodigoLibre(datos.codigo);
  const id = await repositorio.crear(datos);
  return buscarPorId(id);
}

async function actualizar(id, cambios) {
  if (Object.keys(cambios).length === 0) throw new BadRequestError('Envía al menos un campo para actualizar');
  const actual = await buscarPorId(id);
  const nueva = { ...actual, ...cambios };

  verificarFechas(nueva);
  if (cambios.servicio_id !== undefined) await verificarServicio(cambios.servicio_id);

  await repositorio.actualizar(id, nueva);
  return buscarPorId(id);
}

// Se desactiva y no se borra: las órdenes antiguas guardan qué promoción usaron
async function desactivar(id) {
  await buscarPorId(id);
  await repositorio.desactivar(id);
}

module.exports = { listar, buscarPorId, crear, actualizar, desactivar };
