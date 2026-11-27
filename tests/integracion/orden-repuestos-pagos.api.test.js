// Integración de repuestos de la orden y pagos (Fase 3): stock, costo, saldo y ROLLBACK; datos en memoria.
// La competencia real por el último repuesto se prueba contra MySQL en tests/bd/concurrencia.bd.test.js.
jest.mock('../../src/config/db', () => ({
  pool: {},
  probarConexion: async () => ({}),
  conTransaccion: (trabajo) => require('../helpers/bd-taller').conTransaccion(trabajo),
}));
jest.mock('../../src/repositories/ordenes.repository', () => require('../helpers/bd-taller').ordenesRepo);
jest.mock('../../src/repositories/orden-repuestos.repository', () => require('../helpers/bd-taller').ordenRepuestosRepo);
jest.mock('../../src/repositories/pagos.repository', () => require('../helpers/bd-taller').pagosRepo);

const { request, app, esperarError, esperarValidacion } = require('../helpers/api');
const bd = require('../helpers/bd-taller');
const { conRol } = require('../helpers/sesion');

const ASESOR = conRol('asesor');
const TECNICO = conRol('tecnico');
const GERENTE = conRol('gerente');

const stock = (id) => bd.datos().repuestos.find((r) => r.id === id).stock;
const orden = (id) => bd.datos().ordenes.find((o) => o.id === id);
const agregar = (ordenId, cuerpo, rol = TECNICO) => request(app).post(`/api/ordenes/${ordenId}/repuestos`).set(rol).send(cuerpo);
const pagar = (ordenId, cuerpo, rol = ASESOR) => request(app).post(`/api/ordenes/${ordenId}/pagos`).set(rol).send(cuerpo);
const cambiarPago = (ordenId, pagoId, estado, rol = ASESOR) =>
  request(app).patch(`/api/ordenes/${ordenId}/pagos/${pagoId}`).set(rol).send({ estado });

beforeEach(() => bd.reiniciar());
afterEach(() => jest.restoreAllMocks());

describe('POST /api/ordenes/:id/repuestos', () => {
  test('201 · descuenta stock y suma al costo (orden 2: 60 + 45 + 45)', async () => {
    const res = await agregar(2, { repuesto_id: 1, cantidad: 1 });

    expect(res.status).toBe(201);
    expect(res.body.costo).toBe(150);
    expect(res.body.repuestos).toEqual([expect.objectContaining({ repuesto_id: 1, cantidad: 2, subtotal: 90 })]);
    expect(stock(1)).toBe(1);
  });

  test('el precio se congela: si el almacén lo sube, la orden mantiene el de entrada', async () => {
    bd.datos().repuestos.find((r) => r.id === 1).precio = 99;
    const res = await agregar(2, { repuesto_id: 1, cantidad: 1 });
    expect(res.body.repuestos[0].precio_unitario).toBe(45);
  });

  test('201 · repuesto del modelo del auto (pastillas CX-5 en el CX-5)', async () => {
    const res = await agregar(2, { repuesto_id: 2, cantidad: 2 });
    expect(res.body.costo).toBe(105 + 520);
    expect(stock(2)).toBe(6);
  });

  test('409 · stock insuficiente: no se descuenta nada y el costo no cambia', async () => {
    const res = await agregar(2, { repuesto_id: 1, cantidad: 3 });

    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain('quedan 2');
    expect(stock(1)).toBe(2);
    expect(orden(2).costo).toBe(105);
  });

  test('409 · repuesto de otro modelo (pastillas Mazda3 en un CX-5)', async () => {
    const res = await agregar(2, { repuesto_id: 3, cantidad: 1 });
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain('Mazda3');
    expect(stock(3)).toBe(3);
  });

  test.each([
    ['inexistente', 99],
    ['dado de baja', 6],
  ])('404 · repuesto %s', async (_caso, repuestoId) => {
    esperarError(await agregar(2, { repuesto_id: repuestoId, cantidad: 1 }), 404, 'NO_ENCONTRADO');
  });

  test.each([
    ['lista', 3],
    ['entregada', 1],
  ])('409 · orden %s ya no recibe repuestos', async (_caso, ordenId) => {
    esperarError(await agregar(ordenId, { repuesto_id: 1, cantidad: 1 }), 409, 'CONFLICTO');
  });

  test('404 · orden inexistente', async () => {
    esperarError(await agregar(999, { repuesto_id: 1, cantidad: 1 }), 404, 'NO_ENCONTRADO');
  });

  test.each([
    ['cantidad 0', { repuesto_id: 1, cantidad: 0 }, 'cantidad'],
    ['cantidad con decimales', { repuesto_id: 1, cantidad: 1.5 }, 'cantidad'],
    ['sin repuesto', { cantidad: 1 }, 'repuesto_id'],
  ])('400 · %s', async (_caso, cuerpo, campo) => {
    expect(esperarValidacion(await agregar(2, cuerpo))).toContain(campo);
  });
});

describe('DELETE /api/ordenes/:id/repuestos/:repuestoId', () => {
  test('200 · devuelve el stock y recalcula el costo', async () => {
    const res = await request(app).delete('/api/ordenes/2/repuestos/1').set(TECNICO);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ costo: 60, repuestos: [] });
    expect(stock(1)).toBe(3);
  });

  test('404 · la orden no tiene ese repuesto', async () => {
    esperarError(await request(app).delete('/api/ordenes/2/repuestos/2').set(TECNICO), 404, 'NO_ENCONTRADO');
  });

  test('ROLLBACK · si la orden quedaría pagada de más, no se toca ni el stock ni el costo', async () => {
    await pagar(2, { monto: 105, metodo: 'efectivo' });

    const res = await request(app).delete('/api/ordenes/2/repuestos/1').set(TECNICO);

    esperarError(res, 409, 'CONFLICTO');
    expect(stock(1)).toBe(2);
    expect(orden(2).costo).toBe(105);
    expect(bd.datos().ordenRepuestos).toHaveLength(1);
    expect(bd.transaccionesFallidas()).toBe(1);
  });
});

describe('POST /api/ordenes/:id/pagos', () => {
  test('201 · yape aprobado; el código se guarda en mayúsculas', async () => {
    const res = await pagar(2, { monto: 50.5, metodo: 'yape', codigo_operacion: 'yp-7788' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ orden_id: 2, monto: 50.5, estado: 'aprobado', codigo_operacion: 'YP-7788' });
  });

  test('201 · efectivo no necesita código', async () => {
    expect((await pagar(2, { monto: 105, metodo: 'efectivo' })).status).toBe(201);
  });

  test('409 · el pago supera el saldo (dice cuánto queda)', async () => {
    const res = await pagar(2, { monto: 105.01, metodo: 'efectivo' });
    esperarError(res, 409, 'CONFLICTO');
    expect(res.body.mensaje).toContain('S/ 105.00');
  });

  test('un pago pendiente no consume saldo hasta que se aprueba', async () => {
    expect((await pagar(2, { monto: 105, metodo: 'efectivo' })).status).toBe(201);
    // ahora el pendiente de 50 ya no entra
    esperarError(await cambiarPago(2, 3, 'aprobado'), 409, 'CONFLICTO');
  });

  test('409 · código de operación ya registrado', async () => {
    esperarError(await pagar(2, { monto: 10, metodo: 'yape', codigo_operacion: 'YP-0001' }), 409, 'CONFLICTO');
  });

  test('409 · una orden entregada no recibe pagos', async () => {
    esperarError(await pagar(1, { monto: 1, metodo: 'efectivo' }), 409, 'CONFLICTO');
  });

  test.each([
    ['yape sin código', { monto: 10, metodo: 'yape' }, 'codigo_operacion'],
    ['monto como texto', { monto: '10', metodo: 'efectivo' }, 'monto'],
    ['monto con 3 decimales', { monto: 10.555, metodo: 'efectivo' }, 'monto'],
    ['monto cero', { monto: 0, metodo: 'efectivo' }, 'monto'],
    ['método desconocido', { monto: 10, metodo: 'bitcoin' }, 'metodo'],
    ['registrar ya rechazado', { monto: 10, metodo: 'efectivo', estado: 'rechazado' }, 'estado'],
  ])('400 · %s', async (_caso, cuerpo, campo) => {
    expect(esperarValidacion(await pagar(2, cuerpo))).toContain(campo);
  });

  test('403 · el técnico no cobra ni ve pagos', async () => {
    esperarError(await pagar(2, { monto: 10, metodo: 'efectivo' }, TECNICO), 403, 'SIN_PERMISO');
    esperarError(await request(app).get('/api/ordenes/2/pagos').set(TECNICO), 403, 'SIN_PERMISO');
  });
});

describe('PATCH /api/ordenes/:id/pagos/:pagoId', () => {
  test('pendiente → aprobado: ahora sí cuenta como pagado', async () => {
    expect((await cambiarPago(2, 3, 'aprobado')).body.estado).toBe('aprobado');
    expect((await request(app).get('/api/ordenes/2').set(ASESOR)).body).toMatchObject({ pagado: 50, saldo: 55 });
  });

  test('pendiente → rechazado, y un rechazado ya no se aprueba', async () => {
    expect((await cambiarPago(2, 3, 'rechazado')).status).toBe(200);
    esperarError(await cambiarPago(2, 3, 'aprobado'), 409, 'CONFLICTO');
  });

  test('reembolsar: el gerente sí, el asesor no (403)', async () => {
    await cambiarPago(2, 3, 'aprobado');
    esperarError(await cambiarPago(2, 3, 'reembolsado', ASESOR), 403, 'SIN_PERMISO');
    expect((await cambiarPago(2, 3, 'reembolsado', GERENTE)).body.estado).toBe('reembolsado');
  });

  test('409 · no se reembolsa el pago de una orden ya entregada', async () => {
    esperarError(await cambiarPago(1, 1, 'reembolsado', GERENTE), 409, 'CONFLICTO');
  });

  test('404 · el pago es de otra orden', async () => {
    esperarError(await cambiarPago(2, 1, 'aprobado'), 404, 'NO_ENCONTRADO');
  });
});

describe('flujo completo de la orden 2', () => {
  test('repuesto → pago parcial → no se entrega → pago del resto → se entrega', async () => {
    await agregar(2, { repuesto_id: 1, cantidad: 1 }); // costo 150
    for (const estado of ['diagnostico', 'en_proceso', 'listo']) {
      await request(app).patch('/api/ordenes/2').set(TECNICO).send({ estado });
    }
    await pagar(2, { monto: 100, metodo: 'plin', codigo_operacion: 'PL-1234' });
    esperarError(await request(app).patch('/api/ordenes/2').set(TECNICO).send({ estado: 'entregado' }), 409, 'CONFLICTO');

    await pagar(2, { monto: 50, metodo: 'efectivo' });
    const entregada = await request(app).patch('/api/ordenes/2').set(TECNICO).send({ estado: 'entregado' });

    expect(entregada.status).toBe(200);
    expect(entregada.body).toMatchObject({ estado: 'entregado', costo: 150, pagado: 150, saldo: 0 });
    expect(stock(1)).toBe(1);
  });
});
