// Reglas de entrada de pruebas de manejo.
const { body, query } = require('express-validator');
const { enteroPositivo, fechaISO, horaHHMM } = require('./common');
const { ESTADOS, FORMATO_LICENCIA } = require('../models/prueba-manejo.model');

const prohibidos = () => [
  body('id').not().exists().withMessage('El id no se puede enviar'),
  body('estado').not().exists().withMessage('El estado no se envía aquí; usa PATCH /api/pruebas-manejo/:id'),
];

const reglasCrearPrueba = () => [
  ...prohibidos(),
  enteroPositivo('catalogo_id'),
  enteroPositivo('sede_id'),
  enteroPositivo('contacto_id'),
  fechaISO('fecha', 'La fecha'),
  horaHHMM('hora', 'La hora'),
  body('licencia')
    .exists({ values: 'falsy' }).withMessage('La licencia de conducir es obligatoria').bail()
    .isString().withMessage('La licencia debe ser texto').bail()
    .trim().toUpperCase()
    .matches(FORMATO_LICENCIA).withMessage('La licencia debe tener una letra y 8 dígitos, por ejemplo Q12345678'),
];

const reglasReprogramarPrueba = () => [...prohibidos(), fechaISO('fecha', 'La fecha', true), horaHHMM('hora', 'La hora', true)];

const reglasEstadoPrueba = () => [
  body('estado').isIn(['confirmada', 'realizada', 'cancelada']).withMessage('estado debe ser confirmada, realizada o cancelada'),
];

const reglasFiltrosPruebas = () => [
  query('fecha').optional().isISO8601({ strict: true }).withMessage('fecha debe tener formato AAAA-MM-DD'),
  query('sede_id').optional().isInt({ min: 1 }).withMessage('sede_id debe ser un entero positivo').toInt(),
  query('contacto_id').optional().isInt({ min: 1 }).withMessage('contacto_id debe ser un entero positivo').toInt(),
  query('estado').optional().isIn(ESTADOS).withMessage(`estado debe ser: ${ESTADOS.join(', ')}`),
];

module.exports = { reglasCrearPrueba, reglasReprogramarPrueba, reglasEstadoPrueba, reglasFiltrosPruebas };
