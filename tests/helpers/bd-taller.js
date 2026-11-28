// Taller en memoria (Fase 3): órdenes, repuestos usados, pagos y lo que consultan, para pruebas sin MySQL.
// conTransaccion copia el estado antes del trabajo y lo restaura si el trabajo lanza error (= ROLLBACK).
// Las promociones usan fechas lejanas para que las pruebas no dependan del día en que se corren.

let estado;

function reiniciar() {
  estado = {
    contactos: [
      { id: 1, nombre: 'Lucía Ramírez', telefono: '987654321', email: 'lucia.ramirez@mail.com' },
      { id: 2, nombre: 'Carlos Huamán', telefono: '912345678', email: null },
    ],
    vehiculos: [
      { id: 1, placa: 'ABC-123', modelo: 'CX-5', anio: 2022, color: 'Rojo Soul', kilometraje: 28900, contacto_id: 1, activo: true },
      { id: 2, placa: 'BXD-456', modelo: 'Mazda3', anio: 2020, color: 'Gris Machine', kilometraje: 61200, contacto_id: 2, activo: true },
      { id: 3, placa: 'CKM-789', modelo: 'CX-30', anio: 2024, color: null, kilometraje: 9800, contacto_id: 2, activo: true },
      { id: 5, placa: 'ZZZ-999', modelo: 'Mazda2', anio: 2015, color: null, kilometraje: 150000, contacto_id: 1, activo: false },
    ],
    sedes: [
      { id: 1, nombre: 'Kodo Surquillo', distrito: 'Surquillo', activa: true },
      { id: 9, nombre: 'Kodo Cerrada', distrito: 'Lince', activa: false },
    ],
    servicios: [
      { id: 1, nombre: 'Mantenimiento 10 000 km', categoria: 'mantenimiento', precio: 380, activo: true },
      { id: 3, nombre: 'Cambio de pastillas de freno', categoria: 'frenos', precio: 290, activo: true },
      { id: 5, nombre: 'Revisión de batería', categoria: 'electrico', precio: 60, activo: true },
      { id: 8, nombre: 'Servicio retirado', categoria: 'electrico', precio: 10, activo: false },
    ],
    reservas: [
      { id: 1, vehiculo_id: 3, sede_id: 1, servicio_id: 1, estado: 'confirmada', activo: true },
      { id: 2, vehiculo_id: 3, sede_id: 1, servicio_id: 5, estado: 'pendiente', activo: true },
    ],
    promociones: [
      { id: 1, codigo: 'MAZDA20', servicio_id: 1, descuento_pct: 20, activa: true, vigente: true },
      { id: 2, codigo: 'VENCIDA15', servicio_id: 3, descuento_pct: 15, activa: true, vigente: false },
      { id: 3, codigo: 'KODO10', servicio_id: null, descuento_pct: 10, activa: true, vigente: true },
      { id: 4, codigo: 'APAGADA5', servicio_id: null, descuento_pct: 5, activa: false, vigente: true },
    ],
    repuestos: [
      { id: 1, codigo: 'PE01-14-302', nombre: 'Filtro de aceite', modelo_compatible: 'Todos', stock: 2, precio: 45, activo: true },
      { id: 2, codigo: 'KD1Y-33-28Z', nombre: 'Pastillas delanteras', modelo_compatible: 'CX-5', stock: 8, precio: 260, activo: true },
      { id: 3, codigo: 'BP4K-33-23Z', nombre: 'Pastillas delanteras', modelo_compatible: 'Mazda3', stock: 3, precio: 230, activo: true },
      { id: 6, codigo: 'OLD-0001', nombre: 'Repuesto retirado', modelo_compatible: 'Todos', stock: 50, precio: 10, activo: false },
    ],
    // Orden 1: entregada · Orden 2: abierta del CX-5 (vehículo 1) con un filtro ya usado · Orden 3: lista y pagada
    ordenes: [
      { id: 1, vehiculo_id: 1, sede_id: 1, servicio_id: 1, reserva_id: null, promocion_id: null, tecnico: 'Jorge Salas', km_ingreso: 28500, diagnostico: null, precio_servicio: 380, descuento: 0, costo: 380, estado: 'entregado', fecha_ingreso: '2026-10-10 09:00:00', fecha_entrega: '2026-10-11 18:00:00' },
      { id: 2, vehiculo_id: 1, sede_id: 1, servicio_id: 5, reserva_id: null, promocion_id: null, tecnico: 'Rosa Díaz', km_ingreso: 28900, diagnostico: null, precio_servicio: 60, descuento: 0, costo: 105, estado: 'recibido', fecha_ingreso: '2026-10-16 09:30:00', fecha_entrega: null },
      { id: 3, vehiculo_id: 2, sede_id: 1, servicio_id: 3, reserva_id: null, promocion_id: null, tecnico: 'Rosa Díaz', km_ingreso: 61200, diagnostico: 'Pastillas gastadas', precio_servicio: 290, descuento: 0, costo: 290, estado: 'listo', fecha_ingreso: '2026-10-14 08:30:00', fecha_entrega: null },
    ],
    ordenRepuestos: [{ id: 1, orden_id: 2, repuesto_id: 1, cantidad: 1, precio_unitario: 45 }],
    pagos: [
      { id: 1, orden_id: 1, monto: 380, metodo: 'yape', codigo_operacion: 'YP-0001', estado: 'aprobado', fecha_pago: '2026-10-11 17:00:00' },
      { id: 2, orden_id: 3, monto: 290, metodo: 'efectivo', codigo_operacion: null, estado: 'aprobado', fecha_pago: '2026-10-14 12:00:00' },
      { id: 3, orden_id: 2, monto: 50, metodo: 'transferencia', codigo_operacion: 'TR-5050', estado: 'pendiente', fecha_pago: '2026-10-16 10:00:00' },
    ],
  };
}
reiniciar();

const copia = (fila) => (fila ? { ...fila } : null);
const siguienteId = (lista) => Math.max(0, ...lista.map((f) => f.id)) + 1;
const buscar = (lista, id) => estado[lista].find((f) => f.id === id);
const pagadoDe = (ordenId) =>
  estado.pagos.filter((p) => p.orden_id === ordenId && p.estado === 'aprobado').reduce((s, p) => s + p.monto, 0);

/** Igual que el SELECT con JOIN del repositorio real. */
function conJoins(o) {
  const v = buscar('vehiculos', o.vehiculo_id);
  const c = buscar('contactos', v.contacto_id);
  const s = buscar('sedes', o.sede_id);
  const sv = buscar('servicios', o.servicio_id);
  return {
    ...o,
    vehiculo_placa: v.placa, vehiculo_modelo: v.modelo, vehiculo_anio: v.anio, vehiculo_color: v.color,
    contacto_nombre: c.nombre, contacto_telefono: c.telefono, contacto_email: c.email,
    sede_nombre: s.nombre, sede_distrito: s.distrito,
    servicio_nombre: sv.nombre, servicio_categoria: sv.categoria, servicio_precio: sv.precio,
    promocion_codigo: buscar('promociones', o.promocion_id)?.codigo ?? null,
    pagado: pagadoDe(o.id),
  };
}

let transaccionesFallidas = 0;
async function conTransaccion(trabajo) {
  const respaldo = structuredClone(estado);
  try {
    return await trabajo({ enTransaccion: true });
  } catch (error) {
    estado = respaldo;
    transaccionesFallidas += 1;
    throw error;
  }
}

const ordenesRepo = {
  listar: async ({ estado: e, sede_id, vehiculo_id, placa } = {}) =>
    estado.ordenes.map(conJoins)
      .filter((o) => (!e || o.estado === e) && (!sede_id || o.sede_id === sede_id)
        && (!vehiculo_id || o.vehiculo_id === vehiculo_id) && (!placa || o.vehiculo_placa === placa))
      .sort((a, b) => b.fecha_ingreso.localeCompare(a.fecha_ingreso) || b.id - a.id),
  buscarPorId: async (id) => (buscar('ordenes', id) ? conJoins(buscar('ordenes', id)) : null),
  buscarUltimaPorPlaca: async (placa) => {
    const deLaPlaca = estado.ordenes.map(conJoins).filter((o) => o.vehiculo_placa === placa);
    deLaPlaca.sort((a, b) => Number(b.estado !== 'entregado') - Number(a.estado !== 'entregado')
      || b.fecha_ingreso.localeCompare(a.fecha_ingreso) || b.id - a.id);
    return deLaPlaca[0] || null;
  },
  bloquear: async (id) => copia(buscar('ordenes', id)),
  bloquearVehiculo: async (id) => {
    const v = buscar('vehiculos', id);
    return v && v.activo ? copia(v) : null;
  },
  bloquearReserva: async (id) => {
    const r = buscar('reservas', id);
    return r && r.activo ? copia(r) : null;
  },
  modeloDelVehiculo: async (id) => buscar('vehiculos', id)?.modelo ?? null,
  buscarSedeActiva: async (id) => (buscar('sedes', id)?.activa ? { id } : null),
  buscarServicioActivo: async (id) => {
    const s = buscar('servicios', id);
    return s && s.activo ? { id: s.id, precio: s.precio } : null;
  },
  buscarPromocion: async (codigo) => copia(estado.promociones.find((p) => p.codigo === codigo)),
  contarAbiertasDeVehiculo: async (id) => estado.ordenes.filter((o) => o.vehiculo_id === id && o.estado !== 'entregado').length,
  crear: async (datos) => {
    const id = siguienteId(estado.ordenes);
    estado.ordenes.push({ id, ...datos, estado: 'recibido', fecha_ingreso: '2026-11-20 08:00:00', fecha_entrega: null });
    return id;
  },
  marcarReservaAtendida: async (id) => { buscar('reservas', id).estado = 'atendida'; },
  actualizarKilometraje: async (id, km) => {
    const v = buscar('vehiculos', id);
    if (v.kilometraje < km) v.kilometraje = km;
  },
  actualizar: async (id, { tecnico, diagnostico }) => Object.assign(buscar('ordenes', id), { tecnico, diagnostico: diagnostico ?? null }),
  cambiarEstado: async (id, nuevo) => {
    const o = buscar('ordenes', id);
    o.estado = nuevo;
    if (nuevo === 'entregado') o.fecha_entrega = '2026-11-21 18:00:00';
  },
  actualizarCosto: async (id, costo) => { buscar('ordenes', id).costo = costo; },
  sumarPagosAprobados: async (id) => pagadoDe(id),
};

const ordenRepuestosRepo = {
  listarDeOrden: async (ordenId) =>
    estado.ordenRepuestos.filter((l) => l.orden_id === ordenId).map((l) => {
      const r = buscar('repuestos', l.repuesto_id);
      return { repuesto_id: l.repuesto_id, codigo: r.codigo, nombre: r.nombre, cantidad: l.cantidad, precio_unitario: l.precio_unitario, subtotal: Math.round(l.cantidad * l.precio_unitario * 100) / 100 };
    }),
  bloquearRepuesto: async (id) => copia(buscar('repuestos', id)),
  descontarStock: async (id, cantidad) => {
    const r = buscar('repuestos', id);
    if (r.stock < cantidad) return false;
    r.stock -= cantidad;
    return true;
  },
  devolverStock: async (id, cantidad) => { buscar('repuestos', id).stock += cantidad; },
  bloquearLinea: async (ordenId, repuestoId) =>
    copia(estado.ordenRepuestos.find((l) => l.orden_id === ordenId && l.repuesto_id === repuestoId)),
  agregarLinea: async ({ ordenId, repuestoId, cantidad, precioUnitario }) => {
    const linea = estado.ordenRepuestos.find((l) => l.orden_id === ordenId && l.repuesto_id === repuestoId);
    if (linea) linea.cantidad += cantidad;
    else estado.ordenRepuestos.push({ id: siguienteId(estado.ordenRepuestos), orden_id: ordenId, repuesto_id: repuestoId, cantidad, precio_unitario: precioUnitario });
  },
  quitarLinea: async (ordenId, repuestoId) => {
    estado.ordenRepuestos = estado.ordenRepuestos.filter((l) => !(l.orden_id === ordenId && l.repuesto_id === repuestoId));
  },
  totalDeOrden: async (ordenId) =>
    estado.ordenRepuestos.filter((l) => l.orden_id === ordenId).reduce((s, l) => s + l.cantidad * l.precio_unitario, 0),
};

const pagosRepo = {
  listarDeOrden: async (ordenId) => estado.pagos.filter((p) => p.orden_id === ordenId).map(copia),
  buscarPorId: async (id) => copia(buscar('pagos', id)),
  existeCodigo: async (codigo) => estado.pagos.some((p) => p.codigo_operacion === codigo),
  bloquear: async (id, ordenId) => copia(estado.pagos.find((p) => p.id === id && p.orden_id === ordenId)),
  crear: async (datos) => {
    const id = siguienteId(estado.pagos);
    estado.pagos.push({ id, ...datos, codigo_operacion: datos.codigo_operacion ?? null, fecha_pago: '2026-11-20 10:00:00' });
    return id;
  },
  cambiarEstado: async (id, nuevo) => { buscar('pagos', id).estado = nuevo; },
};

module.exports = {
  ordenesRepo,
  ordenRepuestosRepo,
  pagosRepo,
  conTransaccion,
  reiniciar: () => {
    reiniciar();
    transaccionesFallidas = 0;
  },
  datos: () => estado,
  transaccionesFallidas: () => transaccionesFallidas,
};
