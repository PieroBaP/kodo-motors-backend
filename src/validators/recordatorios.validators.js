// Reglas de entrada de recordatorios. parcial = true en PUT: solo se validan los campos enviados.
const { body, query } = require('express-validator');
const { campo, enteroPositivo, fechaISO, textoOpcional } = require('./common');
const { CANALES, ESTADOS, NOTA_MAXIMA } = require('../models/recordatorio.model');

const reglasRecordatorio = (parcial = false) => [
  body('id').not().exists().withMessage('El id no se puede enviar'),
  body('estado').not().exists().withMessage('El estado no se envía aquí; usa PATCH /api/recordatorios/:id'),
  ...(parcial ? [] : [enteroPositivo('vehiculo_id'), enteroPositivo('servicio_id')]),
  fechaISO('fecha_programada', 'La fecha programada', parcial),
  campo('canal', parcial).isIn(CANALES).withMessage(`canal debe ser: ${CANALES.join(', ')}`),
  textoOpcional('nota', NOTA_MAXIMA),
];

const reglasEstadoRecordatorio = () => [
  body('estado').isIn(['enviado', 'agendado', 'descartado']).withMessage('estado debe ser enviado, agendado o descartado'),
];

const reglasFiltrosRecordatorios = () => [
  query('estado').optional().isIn(ESTADOS).withMessage(`estado debe ser: ${ESTADOS.join(', ')}`),
  query('vehiculo_id').optional().isInt({ min: 1 }).withMessage('vehiculo_id debe ser un entero positivo').toInt(),
  query('por_enviar').optional().isIn(['true', 'false']).withMessage('por_enviar debe ser true o false'),
];

module.exports = { reglasRecordatorio, reglasEstadoRecordatorio, reglasFiltrosRecordatorios };
