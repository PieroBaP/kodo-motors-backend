// Reglas de entrada de clientes. parcial = true en PUT: solo se validan los campos enviados.
const { body, query } = require('express-validator');
const { textoObligatorio } = require('./common');

const FORMATO_NOMBRE = /^\p{L}[\p{L} .'’-]*$/u;
// Celular peruano: 9 dígitos que empiezan en 9. Es el canal de WhatsApp del taller
const FORMATO_CELULAR = /^9\d{8}$/;

const reglasCliente = (parcial = false) => [
  body('id').not().exists().withMessage('El id no se puede enviar'),
  body('activo').not().exists().withMessage('activo no se puede enviar; para dar de baja usa DELETE'),

  textoObligatorio('nombre', 'El nombre es obligatorio', parcial)
    .isLength({ min: 2, max: 100 }).withMessage('El nombre debe tener entre 2 y 100 caracteres')
    .matches(FORMATO_NOMBRE).withMessage('El nombre solo admite letras, espacios y . \' -'),

  // Se exige texto: enviado como número, un 0 inicial se perdería
  (parcial ? body('telefono').optional() : body('telefono'))
    .isString().withMessage('El teléfono debe enviarse como texto de 9 dígitos').bail()
    .trim()
    .matches(FORMATO_CELULAR).withMessage('El teléfono debe tener 9 dígitos y empezar en 9'),

  body('email').optional({ values: 'null' })
    .isString().withMessage('El email debe ser texto').bail()
    .trim().toLowerCase()
    .isEmail().withMessage('El email no tiene un formato válido').bail()
    .isLength({ max: 120 }).withMessage('El email admite hasta 120 caracteres'),

  // Estricto: "true" o 1 no valen, para no aceptar por error un permiso de contacto
  body('acepta_whatsapp').optional()
    .custom((valor) => typeof valor === 'boolean').withMessage('acepta_whatsapp debe ser true o false'),
];

const reglasFiltrosClientes = () => [
  query('buscar').optional()
    .isString().withMessage('buscar debe ser un solo valor').bail()
    .trim().isLength({ min: 2, max: 60 }).withMessage('buscar debe tener entre 2 y 60 caracteres'),
  query('incluir_inactivos').optional().isIn(['true', 'false']).withMessage('incluir_inactivos debe ser true o false'),
];

module.exports = { reglasCliente, reglasFiltrosClientes, FORMATO_NOMBRE, FORMATO_CELULAR };
