// Controlador de cotizaciones: lee req, llama al servicio y responde.
const { matchedData } = require('express-validator');
const asyncHandler = require('../utils/asyncHandler');
const servicio = require('../services/cotizaciones.service');

const listar = asyncHandler(async (req, res) => {
  res.json(await servicio.listar(matchedData(req, { locations: ['query'] })));
});

const buscarPorId = asyncHandler(async (req, res) => {
  res.json(await servicio.buscarPorId(Number(req.params.id)));
});

const crear = asyncHandler(async (req, res) => {
  res.status(201).json(await servicio.crear(req.body));
});

const actualizar = asyncHandler(async (req, res) => {
  res.json(await servicio.actualizar(Number(req.params.id), req.body));
});

const cambiarEstado = asyncHandler(async (req, res) => {
  res.json(await servicio.cambiarEstado(Number(req.params.id), req.body.estado));
});

module.exports = { listar, buscarPorId, crear, actualizar, cambiarEstado };
