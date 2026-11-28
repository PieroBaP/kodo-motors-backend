// Reglas de entrada de promociones. parcial = true en PUT: solo se validan los campos enviados.
const { body, query } = require('express-validator');
const { campo, fechaISO, textoObligatorio } = require('./common');
const { FORMATO_CODIGO, DESCUENTO_MINIMO, DESCUENTO_MAXIMO } = require('../models/promocion.model');

// "mazda20" y "MAZDA20" son el mismo código
const codigo = () =>
  body('codigo')
    .exists({ values: 'falsy' }).withMessage('El código es obligatorio').bail()
    .isString().withMessage('El código debe ser texto').bail()
    .trim().toUpperCase()
    .matches(FORMATO_CODIGO).withMessage('El código debe tener de 3 a 20 letras o números, sin espacios');

const reglasPromocion = (parcial = false) => [
  body('id').not().exists().withMessage('El id no se puede enviar'),
  body('activa').not().exists().withMessage('activa no se puede enviar; para desactivar usa DELETE'),
  // En PUT el código no se valida: soloCamposPermitidos lo rechaza porque no se edita
  ...(parcial ? [] : [codigo()]),

  textoObligatorio('descripcion', 'La descripción es obligatoria', parcial).bail()
    .isLength({ min: 5, max: 150 }).withMessage('La descripción debe tener de 5 a 150 caracteres').bail()
    .not().matches(/[<>]/).withMessage('La descripción no admite < ni >'),

  // Opcional y puede ser null: sin servicio, la promoción vale para todos
  body('servicio_id').optional({ values: 'null' })
    .isInt({ min: 1 }).withMessage('servicio_id debe ser un entero positivo o null').toInt(),

  campo('descuento_pct', parcial)
    .exists({ values: 'null' }).withMessage('El descuento es obligatorio').bail()
    .isInt({ min: DESCUENTO_MINIMO, max: DESCUENTO_MAXIMO })
    .withMessage(`El descuento debe ser un entero de ${DESCUENTO_MINIMO} a ${DESCUENTO_MAXIMO}`)
    .toInt(),

  fechaISO('fecha_inicio', 'La fecha de inicio', parcial),
  fechaISO('fecha_fin', 'La fecha de fin', parcial),
];

const reglasFiltrosPromociones = () => [
  query('servicio_id').optional().isInt({ min: 1 }).withMessage('servicio_id debe ser un entero positivo').toInt(),
  query('vigentes').optional().isIn(['true', 'false']).withMessage('vigentes debe ser true o false'),
  query('incluir_inactivas').optional().isIn(['true', 'false']).withMessage('incluir_inactivas debe ser true o false'),
];

module.exports = { reglasPromocion, reglasFiltrosPromociones };
