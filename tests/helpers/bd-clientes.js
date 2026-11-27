// Clientes, vehículos e historial en memoria (datos de database/02_seed.sql) para pruebas sin MySQL.

let clientes;
let vehiculos;
let reservas;
let ordenes;
let pagos;
let encuestas;

function reiniciar() {
  clientes = [
    { id: 1, nombre: 'Lucía Ramírez', telefono: '987654321', email: 'lucia.ramirez@mail.com', acepta_whatsapp: true, activo: true },
    { id: 2, nombre: 'Carlos Huamán', telefono: '912345678', email: null, acepta_whatsapp: false, activo: true },
    { id: 3, nombre: 'Andrea Paredes', telefono: '955123456', email: 'andrea.p@mail.com', acepta_whatsapp: true, activo: true },
    { id: 4, nombre: 'Pedro Antiguo', telefono: '944000111', email: null, acepta_whatsapp: true, activo: false },
  ];
  vehiculos = [
    { id: 1, placa: 'ABC-123', modelo: 'CX-5', anio: 2022, color: 'Rojo Soul', kilometraje: 28500, contacto_id: 1, activo: true },
    { id: 2, placa: 'BXD-456', modelo: 'Mazda3', anio: 2020, color: 'Gris Machine', kilometraje: 61200, contacto_id: 2, activo: true },
    { id: 3, placa: 'CKM-789', modelo: 'CX-30', anio: 2024, color: 'Blanco', kilometraje: 9800, contacto_id: 3, activo: true },
    { id: 4, placa: 'DLP-321', modelo: 'BT-50', anio: 2021, color: 'Azul', kilometraje: 45300, contacto_id: 1, activo: true },
    { id: 5, placa: 'ZZZ-999', modelo: 'Mazda2', anio: 2015, color: null, kilometraje: 150000, contacto_id: 4, activo: false },
  ];
  reservas = [
    { id: 1, vehiculo_id: 1, fecha: '2026-10-20', hora: '09:00', estado: 'confirmada', sede: 'Kodo Surquillo', servicio: 'Mantenimiento 10 000 km', activo: true },
    { id: 2, vehiculo_id: 2, fecha: '2026-10-20', hora: '10:30', estado: 'atendida', sede: 'Kodo Surquillo', servicio: 'Diagnóstico computarizado', activo: true },
  ];
  ordenes = [
    { id: 1, vehiculo_id: 1, fecha_ingreso: '2026-10-10 09:00:00', estado: 'entregado', km_ingreso: 28500, costo: 380, diagnostico: null, tecnico: 'Jorge Salas', sede: 'Kodo Surquillo', servicio: 'Mantenimiento 10 000 km' },
    { id: 2, vehiculo_id: 2, fecha_ingreso: '2026-10-12 10:30:00', estado: 'entregado', km_ingreso: 61200, costo: 290, diagnostico: null, tecnico: 'Rosa Díaz', sede: 'Kodo Surquillo', servicio: 'Cambio de pastillas de freno' },
    { id: 5, vehiculo_id: 1, fecha_ingreso: '2026-10-16 09:30:00', estado: 'recibido', km_ingreso: 28900, costo: 60, diagnostico: null, tecnico: 'Rosa Díaz', sede: 'Kodo La Molina', servicio: 'Revisión de batería' },
  ];
  pagos = [
    { id: 1, orden_id: 1, monto: 200, metodo: 'yape', estado: 'aprobado', fecha_pago: '2026-10-10 12:00:00' },
    { id: 2, orden_id: 2, monto: 290, metodo: 'efectivo', estado: 'aprobado', fecha_pago: '2026-10-12 17:00:00' },
    { id: 3, orden_id: 1, monto: 50, metodo: 'tarjeta', estado: 'rechazado', fecha_pago: '2026-10-10 12:05:00' },
  ];
  encuestas = [{ id: 1, orden_id: 1, puntuacion: 5, recomendaria: true, comentario: 'Atención rápida y muy amable' }];
}
reiniciar();

const copia = (fila) => (fila ? { ...fila } : null);
const siguienteId = (lista) => Math.max(0, ...lista.map((f) => f.id)) + 1;

const clientesRepo = {
  listar: async ({ buscar, incluirInactivos = false } = {}) =>
    clientes
      .filter((c) => incluirInactivos || c.activo)
      .filter((c) => !buscar || c.nombre.toLowerCase().includes(buscar.toLowerCase()) || c.telefono.startsWith(buscar))
      .map(copia),
  buscarPorId: async (id, { incluirInactivos = false } = {}) =>
    copia(clientes.find((c) => c.id === id && (incluirInactivos || c.activo))),
  buscarPorTelefono: async (telefono) => copia(clientes.find((c) => c.telefono === telefono)),
  crear: async (datos) => {
    const id = siguienteId(clientes);
    clientes.push({ id, ...datos, email: datos.email ?? null, activo: true });
    return id;
  },
  actualizar: async (id, datos) => {
    const c = clientes.find((x) => x.id === id && x.activo);
    if (c) Object.assign(c, { nombre: datos.nombre, telefono: datos.telefono, email: datos.email ?? null, acepta_whatsapp: datos.acepta_whatsapp });
  },
  darDeBaja: async (id) => {
    const c = clientes.find((x) => x.id === id && x.activo);
    if (!c) return false;
    c.activo = false;
    return true;
  },
};

const vehiculosRepo = {
  listar: async ({ placa, contacto_id, modelo, incluirInactivos = false } = {}) =>
    vehiculos
      .filter((v) => (incluirInactivos || v.activo) && (!placa || v.placa === placa)
        && (!contacto_id || v.contacto_id === contacto_id) && (!modelo || v.modelo === modelo))
      .sort((a, b) => a.placa.localeCompare(b.placa))
      .map(copia),
  buscarPorId: async (id, { incluirInactivos = false } = {}) =>
    copia(vehiculos.find((v) => v.id === id && (incluirInactivos || v.activo))),
  buscarPorPlaca: async (placa) => copia(vehiculos.find((v) => v.placa === placa)),
  contarActivosDeCliente: async (contactoId) => vehiculos.filter((v) => v.contacto_id === contactoId && v.activo).length,
  crear: async (datos) => {
    const id = siguienteId(vehiculos);
    vehiculos.push({ id, ...datos, color: datos.color ?? null, activo: true });
    return id;
  },
  actualizar: async (id, datos) => {
    const v = vehiculos.find((x) => x.id === id && x.activo);
    if (v) {
      const { placa, modelo, anio, color, kilometraje, contacto_id } = datos;
      Object.assign(v, { placa, modelo, anio, color: color ?? null, kilometraje, contacto_id });
    }
  },
  darDeBaja: async (id) => {
    const v = vehiculos.find((x) => x.id === id && x.activo);
    if (!v) return false;
    v.activo = false;
    return true;
  },
  contarPendientes: async (id) => ({
    citas: reservas.filter((r) => r.vehiculo_id === id && r.activo && ['pendiente', 'confirmada'].includes(r.estado)).length,
    ordenes: ordenes.filter((o) => o.vehiculo_id === id && o.estado !== 'entregado').length,
  }),
};

const sinVehiculo = ({ vehiculo_id: _v, activo: _a, ...resto }) => resto;

const historialRepo = {
  reservasDeVehiculo: async (id) => reservas.filter((r) => r.vehiculo_id === id && r.activo).map(sinVehiculo),
  ordenesDeVehiculo: async (id) => ordenes.filter((o) => o.vehiculo_id === id).map(sinVehiculo),
  pagosDeOrdenes: async (ids) => pagos.filter((p) => ids.includes(p.orden_id)).map(copia),
  encuestasDeOrdenes: async (ids) => encuestas.filter((e) => ids.includes(e.orden_id)).map(copia),
};

module.exports = {
  clientesRepo,
  vehiculosRepo,
  historialRepo,
  reiniciar,
  datos: () => ({ clientes, vehiculos, reservas, ordenes }),
};
