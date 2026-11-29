// Controlador de las rutas públicas del portal: lee req, llama al servicio y responde.
const { matchedData } = require('express-validator');
const asyncHandler = require('../utils/asyncHandler');
const servicio = require('../services/reservas-publicas.service');
const satisfaccion = require('../services/satisfaccion.service');

const reservar = asyncHandler(async (req, res) => {
  // req.body ya viene limpio (placa en mayúsculas, email en minúsculas) y sin campos extra: lo cerró el validador.
  // No se usa matchedData porque con objetos anidados mezcla el objeto crudo con los campos limpios.
  res.status(201).json(await servicio.reservar(req.body));
});

const disponibilidad = asyncHandler(async (req, res) => {
  const { sede_id, fecha } = matchedData(req, { locations: ['query'] });
  res.json(await servicio.disponibilidad(sede_id, fecha));
});

const resumenSatisfaccion = asyncHandler(async (req, res) => {
  res.json(await satisfaccion.resumenPublico());
});

module.exports = { reservar, disponibilidad, resumenSatisfaccion };
