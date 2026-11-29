// Fase 4 en memoria: catálogo, promociones, cotizaciones, pruebas de manejo y recordatorios.
// Las fechas se calculan desde HOY para que las pruebas no caduquen (una promoción "vigente" lo es siempre).
// Clientes y vehículos vienen de bd-clientes; sedes y servicios de bd-memoria (los usa helpers/api.js).
const { hoyISO, sumarDias, diaDeLaSemana } = require('../../src/utils/fechas');
const bdClientes = require('./bd-clientes');

/** Día de lunes a sábado a partir de hoy + n (la sede 1 no abre los domingos). */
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

let catalogo;
let promociones;
let cotizaciones;
let pruebas;
let recordatorios;

function reiniciar() {
  bdClientes.reiniciar();
  const hoy = hoyISO();
  catalogo = [
    { id: 2, modelo: 'Mazda3', version: 'Sedán Prime', anio: 2026, precioUsd: 27490, stock: 3, activo: true },
    { id: 4, modelo: 'CX-5', version: 'Touring', anio: 2026, precioUsd: 39990, stock: 2, activo: true },
    { id: 6, modelo: 'MX-5', version: 'RF', anio: 2025, precioUsd: 45990, stock: 0, activo: true },
    { id: 9, modelo: 'CX-3', version: 'Core', anio: 2022, precioUsd: 19990, stock: 1, activo: false },
  ];
  promociones = [
    { id: 1, codigo: 'MAZDA20', descripcion: '20 % en mantenimiento 10 000 km', servicio_id: 1, descuento_pct: 20, fecha_inicio: sumarDias(hoy, -10), fecha_fin: sumarDias(hoy, 30), activa: true },
    { id: 2, codigo: 'FRENOS15', descripcion: '15 % en cambio de pastillas', servicio_id: 3, descuento_pct: 15, fecha_inicio: sumarDias(hoy, -60), fecha_fin: sumarDias(hoy, -30), activa: true },
    { id: 3, codigo: 'KODO10', descripcion: '10 % en todos los servicios', servicio_id: null, descuento_pct: 10, fecha_inicio: sumarDias(hoy, -5), fecha_fin: sumarDias(hoy, 5), activa: true },
    { id: 4, codigo: 'APAGADA5', descripcion: 'Promoción desactivada', servicio_id: null, descuento_pct: 5, fecha_inicio: sumarDias(hoy, -5), fecha_fin: sumarDias(hoy, 5), activa: false },
  ];
  cotizaciones = [
    { id: 1, contacto_id: 2, catalogo_id: 4, precio_lista: 39990, descuento_pct: 5, forma_pago: 'credito', fecha_emision: sumarDias(hoy, -3), estado: 'vigente' },
    { id: 2, contacto_id: 1, catalogo_id: 2, precio_lista: 27490, descuento_pct: 0, forma_pago: 'contado', fecha_emision: sumarDias(hoy, -40), estado: 'aceptada' },
    { id: 3, contacto_id: 3, catalogo_id: 2, precio_lista: 26990, descuento_pct: 2, forma_pago: 'leasing', fecha_emision: sumarDias(hoy, -20), estado: 'vigente' },
  ];
  pruebas = [
    { id: 1, catalogo_id: 4, sede_id: 1, contacto_id: 1, fecha: diaHabil(2), hora: '10:00', licencia: 'Q12345678', estado: 'confirmada' },
    { id: 2, catalogo_id: 2, sede_id: 1, contacto_id: 3, fecha: diaHabil(3), hora: '09:00', licencia: 'Q87654321', estado: 'solicitada' },
    { id: 3, catalogo_id: 2, sede_id: 2, contacto_id: 2, fecha: sumarDias(hoy, -2), hora: '11:00', licencia: 'B11223344', estado: 'confirmada' },
    { id: 4, catalogo_id: 4, sede_id: 2, contacto_id: 3, fecha: sumarDias(hoy, -9), hora: '15:00', licencia: 'Q87654321', estado: 'cancelada' },
  ];
  recordatorios = [
    { id: 1, vehiculo_id: 1, servicio_id: 1, fecha_programada: sumarDias(hoy, -1), canal: 'whatsapp', estado: 'pendiente', nota: null },
    { id: 2, vehiculo_id: 3, servicio_id: 4, fecha_programada: sumarDias(hoy, 10), canal: 'email', estado: 'pendiente', nota: null },
    { id: 3, vehiculo_id: 2, servicio_id: 3, fecha_programada: sumarDias(hoy, -5), canal: 'llamada', estado: 'enviado', nota: 'Volver a llamar el lunes' },
    { id: 4, vehiculo_id: 4, servicio_id: 1, fecha_programada: sumarDias(hoy, -30), canal: 'whatsapp', estado: 'agendado', nota: null },
  ];
}
reiniciar();

const copia = (fila) => (fila ? { ...fila } : null);
const siguienteId = (lista) => Math.max(0, ...lista.map((f) => f.id)) + 1;
const cambiarSiCoincide = (lista) => async (id, actual, nuevo) => {
  const fila = lista().find((f) => f.id === id && f.estado === actual);
  if (!fila) return false;
  fila.estado = nuevo;
  return true;
};
// bd-clientes cambia sus arreglos al reiniciar: se leen en cada uso
const clientes = () => bdClientes.datos().clientes;
const vehiculos = () => bdClientes.datos().vehiculos;
const NOMBRES_SERVICIO = { 1: 'Mantenimiento 10 000 km', 2: 'Diagnóstico computarizado', 3: 'Cambio de pastillas de freno', 4: 'Alineamiento y balanceo', 5: 'Revisión de batería' };

const catalogoRepo = {
  // Igual que el repositorio real: devuelve un objeto Catalogo (precioUsd en camelCase)
  findById: async (id) => copia(catalogo.find((c) => c.id === id && c.activo)),
};

const conServicio = (fila) => ({ ...fila, servicio_nombre: NOMBRES_SERVICIO[fila.servicio_id] ?? null });

const promocionesRepo = {
  listar: async ({ servicio_id, vigentes = false, incluirInactivas = false } = {}) => {
    const hoy = hoyISO();
    return promociones
      .filter((p) => (incluirInactivas && !vigentes) || p.activa)
      .filter((p) => !vigentes || (p.fecha_inicio <= hoy && hoy <= p.fecha_fin))
      .filter((p) => !servicio_id || p.servicio_id === servicio_id || p.servicio_id === null)
      .sort((a, b) => b.fecha_fin.localeCompare(a.fecha_fin) || a.id - b.id)
      .map(conServicio);
  },
  buscarPorId: async (id) => {
    const p = promociones.find((x) => x.id === id && x.activa);
    return p ? conServicio(p) : null;
  },
  buscarPorCodigo: async (codigo) => copia(promociones.find((p) => p.codigo === codigo)),
  crear: async (datos) => {
    const id = siguienteId(promociones);
    promociones.push({ id, ...datos, servicio_id: datos.servicio_id ?? null, activa: true });
    return id;
  },
  actualizar: async (id, { descripcion, servicio_id, descuento_pct, fecha_inicio, fecha_fin }) => {
    const p = promociones.find((x) => x.id === id && x.activa);
    if (p) Object.assign(p, { descripcion, servicio_id: servicio_id ?? null, descuento_pct, fecha_inicio, fecha_fin });
  },
  desactivar: async (id) => {
    const p = promociones.find((x) => x.id === id && x.activa);
    if (!p) return false;
    p.activa = false;
    return true;
  },
};

const conAuto = (fila) => {
  const auto = catalogo.find((c) => c.id === fila.catalogo_id);
  return { ...fila, modelo: auto.modelo, version: auto.version, anio: auto.anio };
};
const conCliente = (fila) => ({ ...fila, cliente_nombre: clientes().find((c) => c.id === fila.contacto_id)?.nombre });

const cotizacionesRepo = {
  listar: async ({ estado, contacto_id } = {}) => cotizaciones
    .filter((c) => (!estado || c.estado === estado) && (!contacto_id || c.contacto_id === contacto_id))
    .sort((a, b) => b.fecha_emision.localeCompare(a.fecha_emision) || b.id - a.id)
    .map((c) => conCliente(conAuto(c))),
  buscarPorId: async (id) => {
    const c = cotizaciones.find((x) => x.id === id);
    return c ? conCliente(conAuto(c)) : null;
  },
  vigentesDe: async (contactoId, catalogoId) => cotizaciones
    .filter((c) => c.contacto_id === contactoId && c.catalogo_id === catalogoId && c.estado === 'vigente').map(copia),
  crear: async (datos) => {
    const id = siguienteId(cotizaciones);
    cotizaciones.push({ id, ...datos, fecha_emision: hoyISO(), estado: 'vigente' });
    return id;
  },
  actualizar: async (id, { descuento_pct, forma_pago }) => {
    const c = cotizaciones.find((x) => x.id === id && x.estado === 'vigente');
    if (c) Object.assign(c, { descuento_pct, forma_pago });
  },
  cambiarEstado: cambiarSiCoincide(() => cotizaciones),
};

const ACTIVAS = ['solicitada', 'confirmada'];
const pruebasRepo = {
  listar: async ({ fecha, sede_id, estado, contacto_id } = {}) => pruebas
    .filter((p) => (!fecha || p.fecha === fecha) && (!sede_id || p.sede_id === sede_id)
      && (!estado || p.estado === estado) && (!contacto_id || p.contacto_id === contacto_id))
    .sort((a, b) => `${a.fecha}${a.hora}`.localeCompare(`${b.fecha}${b.hora}`) || a.id - b.id)
    .map((p) => conCliente(conAuto(p))),
  buscarPorId: async (id) => {
    const p = pruebas.find((x) => x.id === id);
    return p ? conCliente(conAuto(p)) : null;
  },
  buscarChoques: async ({ catalogo_id, sede_id, contacto_id, fecha, hora, excluirId = 0 }) => pruebas
    .filter((p) => p.fecha === fecha && p.hora === hora && ACTIVAS.includes(p.estado) && p.id !== excluirId
      && ((p.catalogo_id === catalogo_id && p.sede_id === sede_id) || p.contacto_id === contacto_id))
    .map(copia),
  crear: async (datos) => {
    const id = siguienteId(pruebas);
    pruebas.push({ id, ...datos, estado: 'solicitada' });
    return id;
  },
  reprogramar: async (id, { fecha, hora }) => {
    const p = pruebas.find((x) => x.id === id && ACTIVAS.includes(x.estado));
    if (p) Object.assign(p, { fecha, hora });
  },
  cambiarEstado: cambiarSiCoincide(() => pruebas),
};

const conVehiculo = (fila) => {
  const v = vehiculos().find((x) => x.id === fila.vehiculo_id);
  return {
    ...fila,
    placa: v.placa,
    cliente_nombre: clientes().find((c) => c.id === v.contacto_id)?.nombre,
    servicio_nombre: NOMBRES_SERVICIO[fila.servicio_id],
  };
};

const recordatoriosRepo = {
  listar: async ({ estado, vehiculo_id, porEnviar = false } = {}) => {
    const hoy = hoyISO();
    return recordatorios
      .filter((r) => !porEnviar || (r.estado === 'pendiente' && r.fecha_programada <= hoy))
      .filter((r) => (!estado || r.estado === estado) && (!vehiculo_id || r.vehiculo_id === vehiculo_id))
      .sort((a, b) => a.fecha_programada.localeCompare(b.fecha_programada) || a.id - b.id)
      .map(conVehiculo);
  },
  buscarPorId: async (id) => {
    const r = recordatorios.find((x) => x.id === id);
    return r ? conVehiculo(r) : null;
  },
  buscarPendiente: async (vehiculoId, servicioId) =>
    copia(recordatorios.find((r) => r.vehiculo_id === vehiculoId && r.servicio_id === servicioId && r.estado === 'pendiente')),
  crear: async (datos) => {
    const id = siguienteId(recordatorios);
    recordatorios.push({ id, ...datos, nota: datos.nota ?? null, estado: 'pendiente' });
    return id;
  },
  actualizar: async (id, { fecha_programada, canal, nota }) => {
    const r = recordatorios.find((x) => x.id === id && x.estado === 'pendiente');
    if (r) Object.assign(r, { fecha_programada, canal, nota: nota ?? null });
  },
  cambiarEstado: cambiarSiCoincide(() => recordatorios),
};

module.exports = {
  catalogoRepo, promocionesRepo, cotizacionesRepo, pruebasRepo, recordatoriosRepo,
  reiniciar, diaHabil, domingo,
  datos: () => ({ catalogo, promociones, cotizaciones, pruebas, recordatorios }),
};
