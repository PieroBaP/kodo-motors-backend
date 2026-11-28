// Reglas de entrada de órdenes, repuestos de la orden y pagos.
const { body, param, query } = require('express-validator');
const { enteroPositivo, textoObligatorio, textoOpcional, idParam, esTextoONumero } = require('./common');
const { ESTADOS_ORDEN } = require('../models/orden.model');
const {
  METODOS_PAGO, ESTADOS_AL_REGISTRAR, FORMATO_CODIGO_OPERACION, MONTO_MAXIMO,
} = require('../models/pago.model');
const { FORMATO_PLACA, KILOMETRAJE_MAXIMO } = require('../models/vehiculo.model');

const CANTIDAD_MAXIMA = 100;

// Campos que el cliente no decide: el servidor los calcula o los cambia por su propia ruta
const camposDelServidor = () => [
  body('id').not().exists().withMessage('El id no se puede enviar'),
  body('costo').not().exists().withMessage('El costo lo calcula el servidor: servicio − promoción + repuestos'),
  body('estado').not().exists().withMessage('Para cambiar la etapa usa PATCH /api/ordenes/:id'),
];

const reglasCrearOrden = () => [
  ...camposDelServidor(),
  body('reserva_id').optional()
    .custom(esTextoONumero).withMessage('reserva_id debe ser un entero positivo').bail()
    .isInt({ min: 1 }).withMessage('reserva_id debe ser un entero positivo').toInt(),
  // Sin reserva_id, vehículo, sede y servicio son obligatorios; con reserva_id salen de la reserva
  ...['vehiculo_id', 'sede_id', 'servicio_id'].map((nombre) =>
    body(nombre)
      .if((valor, { req }) => valor !== undefined || req.body.reserva_id === undefined)
      .notEmpty().withMessage(`${nombre} es obligatorio (o envía reserva_id)`).bail()
      .custom(esTextoONumero).withMessage(`${nombre} debe ser un entero positivo`).bail()
      .isInt({ min: 1 }).withMessage(`${nombre} debe ser un entero positivo`).toInt()),
  textoObligatorio('tecnico', 'El técnico es obligatorio')
    .isLength({ max: 100 }).withMessage('tecnico admite máximo 100 caracteres'),
  body('km_ingreso')
    .exists({ values: 'null' }).withMessage('km_ingreso es obligatorio').bail()
    .custom(esTextoONumero).withMessage(`km_ingreso debe ser un entero de 0 a ${KILOMETRAJE_MAXIMO}`).bail()
    .isInt({ min: 0, max: KILOMETRAJE_MAXIMO }).withMessage(`km_ingreso debe ser un entero de 0 a ${KILOMETRAJE_MAXIMO}`)
    .toInt(),
  textoOpcional('diagnostico', 255),
  body('codigo_promocion').optional()
    .isString().withMessage('codigo_promocion debe ser texto').bail()
    .trim().toUpperCase()
    .matches(/^[A-Z0-9-]{3,20}$/).withMessage('codigo_promocion debe tener de 3 a 20 letras, números o guiones'),
];

const reglasEditarOrden = () => [
  ...camposDelServidor(),
  textoObligatorio('tecnico', 'El técnico no puede quedar vacío', true)
    .isLength({ max: 100 }).withMessage('tecnico admite máximo 100 caracteres'),
  textoOpcional('diagnostico', 255),
];

const reglasCambioEstado = () => [
  body('estado')
    .exists({ values: 'falsy' }).withMessage('estado es obligatorio').bail()
    .isIn(ESTADOS_ORDEN).withMessage(`estado debe ser uno de: ${ESTADOS_ORDEN.join(', ')}`),
];

const reglasFiltrosOrdenes = () => [
  query('estado').optional().isIn(ESTADOS_ORDEN).withMessage(`estado debe ser uno de: ${ESTADOS_ORDEN.join(', ')}`),
  query('sede_id').optional().isInt({ min: 1 }).withMessage('sede_id debe ser un entero positivo').toInt(),
  query('vehiculo_id').optional().isInt({ min: 1 }).withMessage('vehiculo_id debe ser un entero positivo').toInt(),
  query('placa').optional().trim().toUpperCase().matches(FORMATO_PLACA).withMessage('La placa debe tener el formato ABC-123'),
];

const reglasPlaca = () => [
  param('placa').trim().toUpperCase().matches(FORMATO_PLACA).withMessage('La placa debe tener el formato ABC-123'),
];

const reglasAgregarRepuesto = () => [
  enteroPositivo('repuesto_id'),
  body('cantidad')
    .exists({ values: 'null' }).withMessage('cantidad es obligatoria').bail()
    .custom(esTextoONumero).withMessage(`cantidad debe ser un entero de 1 a ${CANTIDAD_MAXIMA}`).bail()
    .isInt({ min: 1, max: CANTIDAD_MAXIMA }).withMessage(`cantidad debe ser un entero de 1 a ${CANTIDAD_MAXIMA}`)
    .toInt(),
];

const reglasQuitarRepuesto = () => [idParam(), idParam('repuestoId')];

// Montos con máximo dos decimales: 10.5 y 10.50 sí; 10.555 no
const tieneDosDecimales = (valor) => Math.abs(valor * 100 - Math.round(valor * 100)) < 1e-9;

const reglasRegistrarPago = () => [
  body('id').not().exists().withMessage('El id no se puede enviar'),
  body('monto')
    .exists({ values: 'null' }).withMessage('monto es obligatorio').bail()
    .custom((valor) => typeof valor === 'number').withMessage('monto debe ser un número (no texto)').bail()
    .isFloat({ min: 0.01, max: MONTO_MAXIMO }).withMessage(`monto debe estar entre 0.01 y ${MONTO_MAXIMO}`).bail()
    .custom(tieneDosDecimales).withMessage('monto admite máximo 2 decimales'),
  body('metodo')
    .exists({ values: 'falsy' }).withMessage('metodo es obligatorio').bail()
    .isIn(METODOS_PAGO).withMessage(`metodo debe ser uno de: ${METODOS_PAGO.join(', ')}`),
  // Todo pago que no es en efectivo deja un código en el banco o la billetera: sirve para conciliar
  body('codigo_operacion')
    .if((valor, { req }) => (valor !== undefined && valor !== null) || req.body.metodo !== 'efectivo')
    .exists({ values: 'falsy' }).withMessage('codigo_operacion es obligatorio salvo en efectivo').bail()
    .isString().withMessage('codigo_operacion debe ser texto').bail()
    .trim().toUpperCase()
    .matches(FORMATO_CODIGO_OPERACION).withMessage('codigo_operacion debe tener de 4 a 30 letras, números o guiones'),
  body('estado').optional()
    .isIn(ESTADOS_AL_REGISTRAR).withMessage(`Un pago se registra ${ESTADOS_AL_REGISTRAR.join(' o ')}`),
];

const reglasCambioEstadoPago = () => [
  idParam(),
  idParam('pagoId'),
  body('estado')
    .exists({ values: 'falsy' }).withMessage('estado es obligatorio').bail()
    .isIn(['aprobado', 'rechazado', 'reembolsado']).withMessage('estado debe ser aprobado, rechazado o reembolsado'),
];

module.exports = {
  reglasCrearOrden,
  reglasEditarOrden,
  reglasCambioEstado,
  reglasFiltrosOrdenes,
  reglasPlaca,
  reglasAgregarRepuesto,
  reglasQuitarRepuesto,
  reglasRegistrarPago,
  reglasCambioEstadoPago,
};
