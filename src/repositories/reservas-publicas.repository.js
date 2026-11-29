// Repositorio de la reserva pública del portal: único lugar con su SQL.
// registrar() guarda cliente, vehículo y reserva en UNA transacción: o se guarda todo, o nada.
const { pool, conTransaccion } = require('../config/db');

/** Vehículo por placa con el teléfono de su dueño (sin filtro de activo: la placa es UNIQUE siempre). */
async function buscarVehiculoConDueno(placa) {
  const [filas] = await pool.query(
    `SELECT v.id, v.activo, v.contacto_id, c.telefono AS dueno_telefono, c.activo AS dueno_activo
     FROM vehiculos v
     JOIN contactos c ON c.id = v.contacto_id
     WHERE v.placa = ?`,
    [placa],
  );
  const fila = filas[0];
  if (!fila) return null;
  return { ...fila, activo: Boolean(fila.activo), dueno_activo: Boolean(fila.dueno_activo) };
}

/** Cliente por teléfono (sin filtro de activo: el teléfono es UNIQUE también para los dados de baja). */
async function buscarClientePorTelefono(telefono) {
  const [filas] = await pool.query('SELECT id, activo FROM contactos WHERE telefono = ?', [telefono]);
  const fila = filas[0];
  return fila ? { id: fila.id, activo: Boolean(fila.activo) } : null;
}

/** Horas ya tomadas (pendiente o confirmada) de una sede en una fecha, como "HH:MM". Sin datos de nadie. */
async function horasOcupadas(sedeId, fecha) {
  const [filas] = await pool.query(
    `SELECT DISTINCT TIME_FORMAT(hora, '%H:%i') AS hora
     FROM reservas
     WHERE sede_id = ? AND fecha = ? AND activo = 1 AND estado IN ('pendiente', 'confirmada')
     ORDER BY hora`,
    [sedeId, fecha],
  );
  return filas.map((f) => f.hora);
}

/** ¿El vehículo ya tiene una cita vigente a esa fecha y hora (en cualquier sede)? */
async function vehiculoTieneCita(vehiculoId, fecha, hora) {
  const [filas] = await pool.query(
    `SELECT id FROM reservas
     WHERE vehiculo_id = ? AND fecha = ? AND hora = ? AND activo = 1 AND estado IN ('pendiente', 'confirmada')
     LIMIT 1`,
    [vehiculoId, fecha, hora],
  );
  return filas.length > 0;
}

/**
 * Crea lo que falte y la reserva, en una transacción.
 * clienteId / vehiculoId llegan si ya existían; si no, se usan cliente / vehiculo para crearlos.
 */
async function registrar({ clienteId, cliente, vehiculoId, vehiculo, reserva }) {
  return conTransaccion(async (conexion) => {
    let idCliente = clienteId;
    if (!idCliente) {
      const [r] = await conexion.query(
        'INSERT INTO contactos (nombre, telefono, email, acepta_whatsapp) VALUES (?, ?, ?, ?)',
        [cliente.nombre, cliente.telefono, cliente.email ?? null, cliente.acepta_whatsapp],
      );
      idCliente = r.insertId;
    }

    let idVehiculo = vehiculoId;
    if (!idVehiculo) {
      const [r] = await conexion.query(
        'INSERT INTO vehiculos (placa, modelo, anio, kilometraje, contacto_id) VALUES (?, ?, ?, ?, ?)',
        [vehiculo.placa, vehiculo.modelo, vehiculo.anio, vehiculo.kilometraje, idCliente],
      );
      idVehiculo = r.insertId;
    }

    const [r] = await conexion.query(
      `INSERT INTO reservas (fecha, hora, sede_id, servicio_id, vehiculo_id, estado, observacion)
       VALUES (?, ?, ?, ?, ?, 'pendiente', ?)`,
      [reserva.fecha, reserva.hora, reserva.sede_id, reserva.servicio_id, idVehiculo, reserva.observacion ?? null],
    );
    return { reservaId: r.insertId, clienteId: idCliente, vehiculoId: idVehiculo };
  });
}

module.exports = { buscarVehiculoConDueno, buscarClientePorTelefono, horasOcupadas, vehiculoTieneCita, registrar };
