// Reserva pública en memoria: usa los clientes y vehículos de bd-clientes y su propia agenda de reservas.
// registrar() imita la transacción: si algo falla, no deja nada a medias.
const bdClientes = require('./bd-clientes');
const { hoyISO, sumarDias, diaDeLaSemana } = require('../../src/utils/fechas');

/** Día de lunes a sábado desde hoy + n (Surquillo, sede 1, no abre los domingos). */
function diaHabil(n) {
  let fecha = sumarDias(hoyISO(), n);
  while (diaDeLaSemana(fecha) === 0) fecha = sumarDias(fecha, 1);
  return fecha;
}
const domingo = () => {
  let fecha = sumarDias(hoyISO(), 1);
  while (diaDeLaSemana(fecha) !== 0) fecha = sumarDias(fecha, 1);
  return fecha;
};

let agenda;
let fallarAlRegistrar = null;

function reiniciar() {
  bdClientes.reiniciar();
  agenda = [
    { id: 1, sede_id: 1, vehiculo_id: 1, fecha: diaHabil(3), hora: '10:00', estado: 'confirmada', activo: true },
    { id: 2, sede_id: 1, vehiculo_id: 2, fecha: diaHabil(3), hora: '11:00', estado: 'cancelada', activo: true },
    { id: 3, sede_id: 2, vehiculo_id: 3, fecha: diaHabil(3), hora: '15:00', estado: 'pendiente', activo: true },
  ];
  fallarAlRegistrar = null;
}
reiniciar();

const vigente = (r) => r.activo && ['pendiente', 'confirmada'].includes(r.estado);
const siguienteId = (lista) => Math.max(0, ...lista.map((f) => f.id)) + 1;

const reservasPublicasRepo = {
  buscarVehiculoConDueno: async (placa) => {
    const { vehiculos, clientes } = bdClientes.datos();
    const v = vehiculos.find((x) => x.placa === placa);
    if (!v) return null;
    const dueno = clientes.find((c) => c.id === v.contacto_id);
    return { id: v.id, activo: v.activo, contacto_id: v.contacto_id, dueno_telefono: dueno.telefono, dueno_activo: dueno.activo };
  },
  buscarClientePorTelefono: async (telefono) => {
    const c = bdClientes.datos().clientes.find((x) => x.telefono === telefono);
    return c ? { id: c.id, activo: c.activo } : null;
  },
  horasOcupadas: async (sedeId, fecha) =>
    [...new Set(agenda.filter((r) => vigente(r) && r.sede_id === sedeId && r.fecha === fecha).map((r) => r.hora))].sort(),
  vehiculoTieneCita: async (vehiculoId, fecha, hora) =>
    agenda.some((r) => vigente(r) && r.vehiculo_id === vehiculoId && r.fecha === fecha && r.hora === hora),
  registrar: async ({ clienteId, cliente, vehiculoId, vehiculo, reserva }) => {
    if (fallarAlRegistrar) throw fallarAlRegistrar;
    const { clientes, vehiculos } = bdClientes.datos();
    let idCliente = clienteId;
    if (!idCliente) {
      idCliente = siguienteId(clientes);
      clientes.push({ id: idCliente, ...cliente, email: cliente.email ?? null, activo: true });
    }
    let idVehiculo = vehiculoId;
    if (!idVehiculo) {
      idVehiculo = siguienteId(vehiculos);
      vehiculos.push({ id: idVehiculo, ...vehiculo, color: null, contacto_id: idCliente, activo: true });
    }
    const id = siguienteId(agenda);
    agenda.push({ id, ...reserva, vehiculo_id: idVehiculo, estado: 'pendiente', activo: true });
    return { reservaId: id, clienteId: idCliente, vehiculoId: idVehiculo };
  },
};

module.exports = {
  reservasPublicasRepo,
  reiniciar,
  diaHabil,
  domingo,
  agenda: () => agenda,
  /** La próxima llamada a registrar() lanza este error (para simular la base). */
  fallarAlRegistrar: (error) => { fallarAlRegistrar = error; },
};
