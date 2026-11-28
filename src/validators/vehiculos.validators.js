// Reglas de entrada de vehículos. parcial = true en PUT: solo se validan los campos enviados.
const { body, query } = require('express-validator');
const { campo, enteroPositivo, textoOpcional } = require('./common');
const {
  MODELOS_MAZDA, FORMATO_PLACA, ANIO_MINIMO, KILOMETRAJE_MAXIMO, anioMaximo,
} = require('../models/vehiculo.model');

// La placa se guarda en mayúsculas: "abc-123" y "ABC-123" son el mismo auto
const placa = (constructor) =>
  constructor
    .exists({ values: 'falsy' }).withMessage('La placa es obligatoria').bail()
    .isString().withMessage('La placa debe ser texto').bail()
    .trim().toUpperCase()
    .matches(FORMATO_PLACA).withMessage('La placa debe tener el formato ABC-123');

const reglasVehiculo = (parcial = false) => [
  body('id').not().exists().withMessage('El id no se puede enviar'),
  body('activo').not().exists().withMessage('activo no se puede enviar; para dar de baja usa DELETE'),

  placa(campo('placa', parcial)),

  campo('modelo', parcial)
    .isIn(MODELOS_MAZDA).withMessage(`El modelo debe ser uno de: ${MODELOS_MAZDA.join(', ')}`),

  campo('anio', parcial)
    .isInt({ min: ANIO_MINIMO }).withMessage(`El año debe ser un entero desde ${ANIO_MINIMO}`).bail()
    .toInt()
    .custom((anio) => {
      if (anio > anioMaximo()) throw new Error(`El año no puede ser mayor que ${anioMaximo()}`);
      return true;
    }),

  textoOpcional('color', 30),

  body('kilometraje').optional()
    .isInt({ min: 0, max: KILOMETRAJE_MAXIMO }).withMessage(`El kilometraje debe ser un entero de 0 a ${KILOMETRAJE_MAXIMO}`)
    .toInt(),

  enteroPositivo('contacto_id', parcial),
];

const reglasFiltrosVehiculos = () => [
  placa(query('placa').optional()),
  query('contacto_id').optional().isInt({ min: 1 }).withMessage('contacto_id debe ser un entero positivo').toInt(),
  query('modelo').optional().isIn(MODELOS_MAZDA).withMessage(`El modelo debe ser uno de: ${MODELOS_MAZDA.join(', ')}`),
  query('incluir_inactivos').optional().isIn(['true', 'false']).withMessage('incluir_inactivos debe ser true o false'),
];

module.exports = { reglasVehiculo, reglasFiltrosVehiculos };
