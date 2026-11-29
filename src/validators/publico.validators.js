// Formato de la reserva pública del portal (sin sesión). Las reglas que consultan la BD están en
// services/reservas-publicas.service.js.
const { body, query } = require('express-validator');
const { ENTERO_MAXIMO, enteroPositivo, fechaISO, horaHHMM, textoOpcional } = require('./common');
const { FORMATO_NOMBRE, FORMATO_CELULAR } = require('./clientes.validators');
const {
  MODELOS_MAZDA, FORMATO_PLACA, ANIO_MINIMO, KILOMETRAJE_MAXIMO, anioMaximo,
} = require('../models/vehiculo.model');

const CAMPOS_RESERVA = ['sede_id', 'servicio_id', 'fecha', 'hora', 'observacion', 'cliente', 'vehiculo'];
const CAMPOS_CLIENTE = ['nombre', 'telefono', 'email', 'acepta_whatsapp'];
const CAMPOS_VEHICULO = ['placa', 'modelo', 'anio', 'kilometraje'];

const esObjeto = (valor) => typeof valor === 'object' && valor !== null && !Array.isArray(valor);

// Objeto anidado obligatorio que solo admite sus campos: un campo extra (p. ej. "activo") es 400, no se ignora
const objetoCon = (nombre, permitidos) =>
  body(nombre)
    .custom(esObjeto).withMessage(`${nombre} es obligatorio y debe ser un objeto`).bail()
    .custom((valor) => {
      const extra = Object.keys(valor).filter((clave) => !permitidos.includes(clave));
      if (extra.length) throw new Error(`${nombre} no admite: ${extra.join(', ')}`);
      return true;
    });

const reglasReservaPublica = () => [
  body().custom((cuerpo) => {
    const extra = Object.keys(cuerpo || {}).filter((clave) => !CAMPOS_RESERVA.includes(clave));
    if (extra.length) throw new Error(`Campos no permitidos: ${extra.join(', ')}`);
    return true;
  }),

  enteroPositivo('sede_id'),
  enteroPositivo('servicio_id'),
  fechaISO('fecha', 'La fecha'),
  horaHHMM('hora', 'La hora').matches(/:(00|30)$/).withMessage('Las citas se agendan cada 30 minutos (:00 o :30)'),
  textoOpcional('observacion', 255),

  objetoCon('cliente', CAMPOS_CLIENTE),
  body('cliente.nombre')
    .isString().withMessage('El nombre es obligatorio').bail()
    .trim().customSanitizer((valor) => valor.replace(/\s+/g, ' '))
    .isLength({ min: 2, max: 100 }).withMessage('El nombre debe tener entre 2 y 100 caracteres')
    .matches(FORMATO_NOMBRE).withMessage('El nombre solo admite letras, espacios y . \' -'),
  body('cliente.telefono')
    .isString().withMessage('El celular debe enviarse como texto de 9 dígitos').bail()
    .trim().matches(FORMATO_CELULAR).withMessage('El celular debe tener 9 dígitos y empezar en 9'),
  body('cliente.email').optional({ values: 'null' })
    .isString().withMessage('El email debe ser texto').bail()
    .trim().toLowerCase()
    .isEmail().withMessage('El email no tiene un formato válido').bail()
    .isLength({ max: 120 }).withMessage('El email admite hasta 120 caracteres'),
  body('cliente.acepta_whatsapp').optional()
    .custom((valor) => typeof valor === 'boolean').withMessage('acepta_whatsapp debe ser true o false'),

  objetoCon('vehiculo', CAMPOS_VEHICULO),
  body('vehiculo.placa')
    .isString().withMessage('La placa es obligatoria').bail()
    .trim().toUpperCase()
    .matches(FORMATO_PLACA).withMessage('La placa debe tener el formato ABC-123'),
  body('vehiculo.modelo')
    .isIn(MODELOS_MAZDA).withMessage(`El modelo debe ser uno de: ${MODELOS_MAZDA.join(', ')}`),
  body('vehiculo.anio')
    .isInt({ min: ANIO_MINIMO }).withMessage(`El año debe ser un entero desde ${ANIO_MINIMO}`).bail()
    .toInt()
    .custom((anio) => {
      if (anio > anioMaximo()) throw new Error(`El año no puede ser mayor que ${anioMaximo()}`);
      return true;
    }),
  body('vehiculo.kilometraje').optional()
    .isInt({ min: 0, max: KILOMETRAJE_MAXIMO }).withMessage(`El kilometraje debe ser un entero de 0 a ${KILOMETRAJE_MAXIMO}`)
    .toInt(),
];

// Un parámetro repetido llega como arreglo: isString lo rechaza
const reglasDisponibilidad = () => [
  query('sede_id')
    .isString().withMessage('sede_id es obligatorio y debe ser un solo valor').bail()
    .isInt({ min: 1, max: ENTERO_MAXIMO }).withMessage('sede_id debe ser un entero positivo')
    .toInt(),
  query('fecha')
    .isString().withMessage('fecha es obligatoria y debe ser un solo valor').bail()
    .matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('La fecha debe tener formato AAAA-MM-DD').bail()
    .isISO8601({ strict: true }).withMessage('La fecha no existe en el calendario'),
];

module.exports = { reglasReservaPublica, reglasDisponibilidad };
