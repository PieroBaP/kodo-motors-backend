/**
 * Reserva pública del portal de clientes: el cliente agenda SIN cuenta, con su celular y su placa.
 *
 * Reglas (además de las de agenda de toda reserva):
 *  - El celular identifica al cliente y la placa al auto: si ya existen, se reutilizan; si no, se crean.
 *  - Una placa registrada solo se agenda con el celular de su dueño: nadie reserva con el auto de otro.
 *  - Lo que ya existe NO se modifica desde aquí (nombre, email, kilometraje): eso lo hace el taller con sesión.
 *  - Los mensajes de error no revelan datos de otros clientes: solo piden contactar al taller.
 */
const { NotFoundError, ConflictError } = require('../middlewares/errors/AppError');
const repositorio = require('../repositories/reservas-publicas.repository');
const repoSedes = require('../repositories/sedes.repository');
const repoServicios = require('../repositories/servicios.repository');
const { verificarAgenda } = require('./reserva.service');

const CONTACTAR_TALLER = 'Comunícate con el taller para agendar con esta placa';

async function buscarSedeYServicio(sedeId, servicioId) {
  const sede = await repoSedes.buscarPorId(sedeId);
  if (!sede) throw new NotFoundError(`La sede con id ${sedeId} no existe o está dada de baja`);
  const servicio = await repoServicios.buscarPorId(servicioId);
  if (!servicio) throw new NotFoundError(`El servicio con id ${servicioId} no existe o está dado de baja`);
  return { sede, servicio };
}

/** Decide si el cliente y el vehículo ya existen. Devuelve sus ids o null si hay que crearlos. */
async function identificar(cliente, vehiculo) {
  const auto = await repositorio.buscarVehiculoConDueno(vehiculo.placa);
  if (auto) {
    // REGLA: la placa ya está registrada → solo su dueño (mismo celular) puede agendar con ella
    if (!auto.activo || !auto.dueno_activo || auto.dueno_telefono !== cliente.telefono) {
      throw new ConflictError(`La placa ${vehiculo.placa} ya está registrada con otro celular. ${CONTACTAR_TALLER}`);
    }
    return { clienteId: auto.contacto_id, vehiculoId: auto.id };
  }

  const existente = await repositorio.buscarClientePorTelefono(cliente.telefono);
  if (existente && !existente.activo) {
    throw new ConflictError('Ese celular pertenece a un cliente dado de baja. Comunícate con el taller');
  }
  return { clienteId: existente ? existente.id : null, vehiculoId: null };
}

/** Lo único que ve el portal: la cita, sin ids internos del cliente ni sus datos. */
const aRespuesta = ({ reservaId, reserva, sede, servicio, placa }) => ({
  id: reservaId,
  estado: 'pendiente',
  fecha: reserva.fecha,
  hora: reserva.hora,
  sede: sede.nombre,
  servicio: servicio.nombre,
  placa,
});

async function reservar({ cliente, vehiculo, ...reserva }) {
  const { sede, servicio } = await buscarSedeYServicio(reserva.sede_id, reserva.servicio_id);
  await verificarAgenda(reserva);

  // Se revisa TODO antes de crear nada: si algo falla, no quedan clientes o autos sueltos
  const ocupadas = await repositorio.horasOcupadas(reserva.sede_id, reserva.fecha);
  if (ocupadas.includes(reserva.hora)) {
    throw new ConflictError(`La hora ${reserva.hora} ya está tomada en ${sede.nombre}. Elige otra`);
  }

  const { clienteId, vehiculoId } = await identificar(cliente, vehiculo);
  if (vehiculoId && (await repositorio.vehiculoTieneCita(vehiculoId, reserva.fecha, reserva.hora))) {
    throw new ConflictError('Tu vehículo ya tiene una cita a esa fecha y hora');
  }

  try {
    const { reservaId } = await repositorio.registrar({
      clienteId,
      cliente: { acepta_whatsapp: true, ...cliente },
      vehiculoId,
      vehiculo: { kilometraje: 0, ...vehiculo },
      reserva,
    });
    return aRespuesta({ reservaId, reserva, sede, servicio, placa: vehiculo.placa });
  } catch (error) {
    // Dos personas registrando el mismo celular o placa a la vez: la base (UNIQUE) frena al segundo
    if (error.code === 'ER_DUP_ENTRY') throw new ConflictError('Otra reserva con estos datos se registró al mismo tiempo. Intenta de nuevo');
    throw error;
  }
}

async function disponibilidad(sedeId, fecha) {
  const sede = await repoSedes.buscarPorId(sedeId);
  if (!sede) throw new NotFoundError(`La sede con id ${sedeId} no existe o está dada de baja`);
  return { sede_id: sedeId, fecha, ocupadas: await repositorio.horasOcupadas(sedeId, fecha) };
}

module.exports = { reservar, disponibilidad };
