// Reserva pública del portal (Plan v1, Fase 1): sin sesión, con celular y placa. Datos en memoria.
jest.mock('../../src/repositories/reservas-publicas.repository', () => require('../helpers/bd-publico').reservasPublicasRepo);

const { request, app, esperarError, esperarValidacion, reiniciarDatos } = require('../helpers/api');
const bd = require('../helpers/bd-publico');
const bdClientes = require('../helpers/bd-clientes');

const fecha = bd.diaHabil(3);

// Cliente nuevo con auto nuevo: sede 1 (Surquillo, 08:00–18:00), diagnóstico de 60 minutos
const reserva = (cambios = {}) => ({
  sede_id: 1,
  servicio_id: 2,
  fecha,
  hora: '09:00',
  observacion: 'Ruido al frenar',
  cliente: { nombre: 'Rosa  Quispe', telefono: '933111222', email: 'Rosa.Q@Correo.PE', acepta_whatsapp: true },
  vehiculo: { placa: 'kdo-777', modelo: 'CX-30', anio: 2023, kilometraje: 15000 },
  ...cambios,
});

const enviar = (cuerpo) => request(app).post('/api/publico/reservas').send(cuerpo);
const contar = () => ({ clientes: bdClientes.datos().clientes.length, vehiculos: bdClientes.datos().vehiculos.length, citas: bd.agenda().length });

beforeEach(() => {
  reiniciarDatos();
  bd.reiniciar();
});

describe('GET /api/publico/disponibilidad', () => {
  test('200 · sin token; solo las horas vigentes, sin datos de nadie', async () => {
    const res = await request(app).get(`/api/publico/disponibilidad?sede_id=1&fecha=${fecha}`);

    expect(res.status).toBe(200);
    // La de las 11:00 está cancelada: esa hora queda libre
    expect(res.body).toEqual({ sede_id: 1, fecha, ocupadas: ['10:00'] });
  });

  test('400 · faltan sede_id y fecha', async () => {
    expect(esperarValidacion(await request(app).get('/api/publico/disponibilidad')).sort()).toEqual(['fecha', 'sede_id']);
  });

  test('400 · fecha que no existe', async () => {
    expect(esperarValidacion(await request(app).get('/api/publico/disponibilidad?sede_id=1&fecha=2026-02-30'))).toEqual(['fecha']);
  });

  test('404 · sede inexistente', async () => {
    esperarError(await request(app).get(`/api/publico/disponibilidad?sede_id=99&fecha=${fecha}`), 404, 'NO_ENCONTRADO');
  });
});

describe('POST /api/publico/reservas · casos que reservan', () => {
  test('201 · cliente y auto nuevos, sin token; la respuesta no trae datos personales', async () => {
    const antes = contar();
    const res = await enviar(reserva());

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: expect.any(Number), estado: 'pendiente', fecha, hora: '09:00',
      sede: 'Kodo Surquillo', servicio: 'Diagnóstico computarizado', placa: 'KDO-777',
    });
    expect(contar()).toEqual({ clientes: antes.clientes + 1, vehiculos: antes.vehiculos + 1, citas: antes.citas + 1 });

    // El validador limpió los datos antes de guardarlos
    const nuevo = bdClientes.datos().clientes.at(-1);
    expect(nuevo).toMatchObject({ nombre: 'Rosa Quispe', telefono: '933111222', email: 'rosa.q@correo.pe' });
    expect(bdClientes.datos().vehiculos.at(-1)).toMatchObject({ placa: 'KDO-777', contacto_id: nuevo.id });
  });

  test('201 · celular ya registrado con auto nuevo: reutiliza al cliente y NO cambia su nombre', async () => {
    const antes = contar();
    const res = await enviar(reserva({ cliente: { nombre: 'Otro Nombre', telefono: '987654321' } }));

    expect(res.status).toBe(201);
    expect(contar().clientes).toBe(antes.clientes);
    expect(bdClientes.datos().vehiculos.at(-1).contacto_id).toBe(1);
    expect(bdClientes.datos().clientes.find((c) => c.id === 1).nombre).toBe('Lucía Ramírez');
  });

  test('201 · placa ya registrada con el celular de su dueño: reutiliza auto y cliente', async () => {
    const antes = contar();
    const res = await enviar(reserva({
      cliente: { nombre: 'Lucía Ramírez', telefono: '987654321' },
      vehiculo: { placa: 'ABC-123', modelo: 'CX-5', anio: 2022 },
    }));

    expect(res.status).toBe(201);
    expect(contar()).toEqual({ ...antes, citas: antes.citas + 1 });
    expect(bd.agenda().at(-1)).toMatchObject({ vehiculo_id: 1, estado: 'pendiente' });
  });

  test('201 · una hora cancelada se puede volver a tomar', async () => {
    expect((await enviar(reserva({ hora: '11:00' }))).status).toBe(201);
  });
});

describe('POST /api/publico/reservas · reglas (409)', () => {
  test('REGLA · placa de otro cliente: 409 sin revelar de quién es, y no se crea nada', async () => {
    const antes = contar();
    const res = await enviar(reserva({ vehiculo: { placa: 'ABC-123', modelo: 'CX-5', anio: 2022 } }));

    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toMatch(/otro celular/);
    expect(res.body.mensaje).not.toMatch(/Lucía|987654321/);
    expect(contar()).toEqual(antes);
  });

  test('placa dada de baja: 409 y que contacte al taller', async () => {
    const res = await enviar(reserva({
      cliente: { nombre: 'Pedro Antiguo', telefono: '944000111' },
      vehiculo: { placa: 'ZZZ-999', modelo: 'Mazda2', anio: 2015 },
    }));
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toMatch(/taller/);
  });

  test('celular de un cliente dado de baja con auto nuevo: 409', async () => {
    const res = await enviar(reserva({ cliente: { nombre: 'Pedro Antiguo', telefono: '944000111' } }));
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toMatch(/dado de baja/);
  });

  test('REGLA · hora ya tomada en la sede: 409 y no se crea el cliente', async () => {
    const antes = contar();
    const res = await enviar(reserva({ hora: '10:00' }));

    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toMatch(/10:00 ya está tomada/);
    expect(contar()).toEqual(antes);
  });

  test('el auto ya tiene cita a esa hora en otra sede: 409', async () => {
    const res = await enviar(reserva({
      sede_id: 1, hora: '15:00',
      cliente: { nombre: 'Andrea Paredes', telefono: '955123456' },
      vehiculo: { placa: 'CKM-789', modelo: 'CX-30', anio: 2024 },
    }));
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toMatch(/ya tiene una cita/);
  });

  test('dos registros simultáneos (UNIQUE de la base): 409 y no un 500', async () => {
    bd.fallarAlRegistrar(Object.assign(new Error('Duplicate entry'), { code: 'ER_DUP_ENTRY' }));
    esperarError(await enviar(reserva()), 409, 'CONFLICTO');
  });
});

describe('POST /api/publico/reservas · agenda y datos', () => {
  test('domingo en una sede que no abre: 400', async () => {
    esperarError(await enviar(reserva({ fecha: bd.domingo() })), 400, 'SOLICITUD_INVALIDA');
  });

  test('el servicio no termina antes del cierre: 400', async () => {
    esperarError(await enviar(reserva({ hora: '17:30' })), 400, 'SOLICITUD_INVALIDA');
  });

  test('404 · servicio inexistente', async () => {
    esperarError(await enviar(reserva({ servicio_id: 99 })), 404, 'NO_ENCONTRADO');
  });

  test('400 · celular, placa y hora mal escritos', async () => {
    const res = await enviar(reserva({
      hora: '09:15',
      cliente: { nombre: 'Rosa Quispe', telefono: '12345' },
      vehiculo: { placa: 'KDO777', modelo: 'CX-30', anio: 2023 },
    }));
    expect(esperarValidacion(res).sort()).toEqual(['cliente.telefono', 'hora', 'vehiculo.placa']);
  });

  test('400 · no se puede elegir el estado ni colar campos en cliente o vehículo', async () => {
    const res = await enviar({
      ...reserva(),
      estado: 'confirmada',
      cliente: { ...reserva().cliente, activo: false },
      vehiculo: { ...reserva().vehiculo, contacto_id: 1 },
    });
    expect(esperarValidacion(res).sort()).toEqual(['', 'cliente', 'vehiculo']);
  });

  test('400 · faltan cliente y vehículo', async () => {
    const { cliente: _c, vehiculo: _v, ...soloCita } = reserva();
    expect(esperarValidacion(await enviar(soloCita))).toEqual(expect.arrayContaining(['cliente', 'vehiculo']));
  });
});

describe('429 · límite de reservas públicas', () => {
  test('tras el límite por IP se bloquea, aunque la petición sea válida', async () => {
    // El límite se lee al cargar la app: se carga una copia aparte con un límite bajo
    process.env.LIMITE_RESERVA_PUBLICA = '2';
    let appLimitada;
    jest.isolateModules(() => {
      appLimitada = require('../../src/app');
    });
    process.env.LIMITE_RESERVA_PUBLICA = '100000';

    for (let i = 0; i < 2; i += 1) {
      expect((await request(appLimitada).post('/api/publico/reservas').send({})).status).toBe(400);
    }
    esperarError(await request(appLimitada).post('/api/publico/reservas').send(reserva()), 429, 'DEMASIADAS_PETICIONES');
  });
});
