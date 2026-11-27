// Reglas de entrada de cotizaciones.
const { body, query } = require('express-validator');
const { campo, enteroPositivo } = require('./common');
const { FORMAS_PAGO, ESTADOS, DESCUENTO_MAXIMO } = require('../models/cotizacion.model');

const prohibidos = () => [
  body('id').not().exists().withMessage('El id no se puede enviar'),
  body('precio_lista').not().exists().withMessage('precio_lista no se envía: se toma del catálogo'),
  body('estado').not().exists().withMessage('El estado no se envía aquí; usa PATCH /api/cotizaciones/:id'),
  body('fecha_emision').not().exists().withMessage('La fecha de emisión la pone el sistema'),
];

const descuento = () =>
  body('descuento_pct').optional()
    .isFloat({ min: 0, max: DESCUENTO_MAXIMO }).withMessage(`El descuento debe estar entre 0 y ${DESCUENTO_MAXIMO} %`).bail()
    .matches(/^\d+(\.\d{1,2})?$/).withMessage('El descuento admite máximo 2 decimales').bail()
    .toFloat();

const formaPago = (parcial) =>
  campo('forma_pago', parcial)
    .isIn(FORMAS_PAGO).withMessage(`forma_pago debe ser: ${FORMAS_PAGO.join(', ')}`);

const reglasCrearCotizacion = () => [
  ...prohibidos(),
  enteroPositivo('contacto_id'),
  enteroPositivo('catalogo_id'),
  descuento(),
  formaPago(false),
];

const reglasEditarCotizacion = () => [...prohibidos(), descuento(), formaPago(true)];

const reglasEstadoCotizacion = () => [
  body('estado').isIn(['aceptada', 'rechazada']).withMessage('estado debe ser aceptada o rechazada'),
];

const reglasFiltrosCotizaciones = () => [
  query('estado').optional().isIn(ESTADOS).withMessage(`estado debe ser: ${ESTADOS.join(', ')}`),
  query('contacto_id').optional().isInt({ min: 1 }).withMessage('contacto_id debe ser un entero positivo').toInt(),
];

module.exports = { reglasCrearCotizacion, reglasEditarCotizacion, reglasEstadoCotizacion, reglasFiltrosCotizaciones };
