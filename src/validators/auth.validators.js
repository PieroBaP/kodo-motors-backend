// Reglas de entrada de autenticación y usuarios.
const { body, query } = require('express-validator');
const { ROLES } = require('../models/usuario.model');

const LARGO_MINIMO_PASSWORD = 12;

const email = () =>
  body('email')
    .isString().withMessage('El email es obligatorio').bail()
    .trim().toLowerCase()
    .isEmail().withMessage('El email no tiene un formato válido').bail()
    .isLength({ max: 120 }).withMessage('El email admite hasta 120 caracteres');

const reglasLogin = () => [
  email(),
  body('password')
    .isString().withMessage('La contraseña es obligatoria').bail()
    .isLength({ min: 1, max: 128 }).withMessage('La contraseña es obligatoria'),
];

const reglasUsuario = () => [
  body('nombre')
    .isString().withMessage('El nombre es obligatorio').bail()
    .trim().isLength({ min: 2, max: 100 }).withMessage('El nombre debe tener de 2 a 100 caracteres').bail()
    .not().matches(/[<>]/).withMessage('El nombre no admite < ni >'),
  email(),
  body('password')
    .isString().withMessage('La contraseña es obligatoria').bail()
    // bcrypt solo usa los primeros 72 bytes: más largo daría una falsa sensación de seguridad
    .isLength({ min: LARGO_MINIMO_PASSWORD, max: 72 }).withMessage(`La contraseña debe tener de ${LARGO_MINIMO_PASSWORD} a 72 caracteres`).bail()
    .matches(/[A-Za-z]/).withMessage('La contraseña debe incluir letras').bail()
    .matches(/\d/).withMessage('La contraseña debe incluir números'),
  body('rol').isIn(ROLES).withMessage(`El rol debe ser uno de: ${ROLES.join(', ')}`),
  body('sede_id').optional({ values: 'null' }).isInt({ min: 1 }).withMessage('sede_id debe ser un entero positivo').toInt(),
];

const reglasFiltrosUsuarios = () => [
  query('incluir_inactivos').optional().isIn(['true', 'false']).withMessage('incluir_inactivos debe ser true o false'),
];

module.exports = { reglasLogin, reglasUsuario, reglasFiltrosUsuarios, LARGO_MINIMO_PASSWORD };
