// Reglas de negocio de pruebas de manejo.
const repositorio = require('../repositories/pruebas-manejo.repository');
const clientesRepositorio = require('../repositories/clientes.repository');
const catalogoRepositorio = require('../repositories/catalogo.repository');
const sedesRepositorio = require('../repositories/sedes.repository');
const {
  aRespuesta, TRANSICIONES, ESTADOS_ACTIVOS, DURACION_MIN, DIAS_MAXIMOS_ANTICIPACION,
} = require('../models/prueba-manejo.model');
const { verificarTransicion } = require('../utils/estados');
const { minutosDelDia, diaDeLaSemana } = require('../utils/fechas');
const { NotFoundError, ConflictError, BadRequestError } = require('../middlewares/errors/AppError');

async function listar(filtros = {}) {
  return (await repositorio.listar(filtros)).map(aRespuesta);
}

async function buscarFila(id) {
  const prueba = await repositorio.buscarPorId(id);
  if (!prueba) throw new NotFoundError(`No existe una prueba de manejo con id ${id}`);
  return prueba;
}

async function buscarPorId(id) {
  return aRespuesta(await buscarFila(id));
}

/** Futura, dentro de 30 días, no en domingo si la sede no abre, y dentro del horario de la sede. */
function verificarAgenda({ fecha, hora }, sede) {
  const inicio = new Date(`${fecha}T${hora}:00`);
  const ahora = new Date();
  if (inicio <= ahora) throw new BadRequestError('La prueba de manejo no puede ser en una fecha u hora pasada');

  const limite = new Date(ahora);
  limite.setDate(limite.getDate() + DIAS_MAXIMOS_ANTICIPACION);
  if (inicio > limite) {
    throw new BadRequestError(`Se puede agendar con máximo ${DIAS_MAXIMOS_ANTICIPACION} días de anticipación`);
  }
  if (diaDeLaSemana(fecha) === 0 && !sede.atiende_domingo) {
    throw new BadRequestError(`La sede ${sede.nombre} no atiende los domingos`);
  }
  const minuto = minutosDelDia(hora);
  if (minuto < minutosDelDia(sede.hora_apertura) || minuto + DURACION_MIN > minutosDelDia(sede.hora_cierre)) {
    throw new BadRequestError(
      `La prueba dura ${DURACION_MIN} minutos y debe caber en el horario de la sede `
      + `(${String(sede.hora_apertura).slice(0, 5)} a ${String(sede.hora_cierre).slice(0, 5)})`,
    );
  }
}

/** REGLA: el mismo auto no se presta dos veces a la misma hora, y un cliente no maneja dos autos a la vez. */
async function verificarSinChoques(prueba, excluirId) {
  const choques = await repositorio.buscarChoques({ ...prueba, excluirId });
  if (choques.some((c) => c.catalogo_id === prueba.catalogo_id && c.sede_id === prueba.sede_id)) {
    throw new ConflictError(`Ese auto ya tiene una prueba de manejo en esa sede el ${prueba.fecha} a las ${prueba.hora}`);
  }
  if (choques.length > 0) {
    throw new ConflictError(`El cliente ya tiene otra prueba de manejo el ${prueba.fecha} a las ${prueba.hora}`);
  }
}

async function buscarSede(sedeId) {
  const sede = await sedesRepositorio.buscarPorId(sedeId);
  if (!sede) throw new NotFoundError(`La sede con id ${sedeId} no existe o está inactiva`);
  return sede;
}

async function crear(datos) {
  if (!(await clientesRepositorio.buscarPorId(datos.contacto_id))) {
    throw new NotFoundError(`El cliente con id ${datos.contacto_id} no existe`);
  }
  if (!(await catalogoRepositorio.findById(datos.catalogo_id))) {
    throw new NotFoundError(`El auto con id ${datos.catalogo_id} no existe en el catálogo o está inactivo`);
  }
  verificarAgenda(datos, await buscarSede(datos.sede_id));
  await verificarSinChoques(datos);
  const id = await repositorio.crear(datos);
  return buscarPorId(id);
}

async function reprogramar(id, cambios) {
  if (Object.keys(cambios).length === 0) throw new BadRequestError('Envía la nueva fecha, la nueva hora o ambas');
  const actual = await buscarFila(id);
  if (!ESTADOS_ACTIVOS.includes(actual.estado)) {
    throw new ConflictError(`La prueba de manejo está ${actual.estado} y ya no se puede reprogramar`);
  }
  const nueva = { ...actual, ...cambios };
  verificarAgenda(nueva, await buscarSede(actual.sede_id));
  await verificarSinChoques(nueva, id);
  await repositorio.reprogramar(id, nueva);
  return buscarPorId(id);
}

async function cambiarEstado(id, estado) {
  const actual = await buscarFila(id);
  verificarTransicion(TRANSICIONES, actual.estado, estado, 'La prueba de manejo');
  // No se marca como realizada algo que todavía no pasó
  if (estado === 'realizada' && new Date(`${actual.fecha}T${actual.hora}:00`) > new Date()) {
    throw new ConflictError(`La prueba es el ${actual.fecha} a las ${actual.hora}: aún no se puede marcar como realizada`);
  }
  if (!(await repositorio.cambiarEstado(id, actual.estado, estado))) {
    throw new ConflictError('La prueba de manejo cambió mientras se procesaba: vuelve a consultarla');
  }
  return buscarPorId(id);
}

module.exports = { listar, buscarPorId, crear, reprogramar, cambiarEstado };
