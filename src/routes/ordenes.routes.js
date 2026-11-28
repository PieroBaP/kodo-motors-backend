// Rutas de órdenes de servicio, se montan en /api/ordenes (permisos en config/permisos.js).
//   Leer y mover el tablero:  admin, gerente, asesor, técnico   (proteger('ordenes') en routes/index.js)
//   Abrir y editar órdenes:   admin, gerente, asesor            (proteger('ordenes_apertura'))
//   Pagos:                    admin, gerente, asesor            (proteger('pagos'))
//   Reembolsar un pago:       admin, gerente                    (proteger('reembolsos'))
const { Router } = require('express');
const controlador = require('../controllers/ordenes.controller');
const { proteger } = require('../config/permisos');
const { idParam, soloCamposPermitidos } = require('../validators/common');
const v = require('../validators/ordenes.validators');
const { CAMPOS_CREAR, CAMPOS_EDITAR } = require('../models/orden.model');
const { CAMPOS_REGISTRAR } = require('../models/pago.model');
const validar = require('../validators/validar');

const enrutador = Router();
const apertura = proteger('ordenes_apertura');
const caja = proteger('pagos');

// Reembolsar devuelve dinero: lo decide un admin o gerente, no cualquiera que cobra
const reembolsoAutorizado = (req, res, next) =>
  req.body?.estado === 'reembolsado' ? proteger('reembolsos')(req, res, next) : next();

enrutador.get('/', v.reglasFiltrosOrdenes(), validar, controlador.listar);
enrutador.get('/:id', idParam(), validar, controlador.detalle);
enrutador.post('/', apertura, v.reglasCrearOrden(), validar, soloCamposPermitidos(CAMPOS_CREAR), controlador.crear);
enrutador.put('/:id', apertura, idParam(), v.reglasEditarOrden(), validar, soloCamposPermitidos(CAMPOS_EDITAR), controlador.actualizar);
enrutador.patch('/:id', idParam(), v.reglasCambioEstado(), validar, soloCamposPermitidos(['estado']), controlador.cambiarEstado);

enrutador.get('/:id/repuestos', idParam(), validar, controlador.listarRepuestos);
enrutador.post('/:id/repuestos', idParam(), v.reglasAgregarRepuesto(), validar, soloCamposPermitidos(['repuesto_id', 'cantidad']), controlador.agregarRepuesto);
enrutador.delete('/:id/repuestos/:repuestoId', v.reglasQuitarRepuesto(), validar, controlador.quitarRepuesto);

enrutador.get('/:id/pagos', caja, idParam(), validar, controlador.listarPagos);
enrutador.post('/:id/pagos', caja, idParam(), v.reglasRegistrarPago(), validar, soloCamposPermitidos(CAMPOS_REGISTRAR), controlador.registrarPago);
enrutador.patch('/:id/pagos/:pagoId', caja, reembolsoAutorizado, v.reglasCambioEstadoPago(), validar, soloCamposPermitidos(['estado']), controlador.cambiarEstadoPago);

module.exports = enrutador;
