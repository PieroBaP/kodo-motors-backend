// Controlador de pruebas de manejo: lee req, llama al servicio y responde.
const { matchedData } = require('express-validator');
const asyncHandler = require('../utils/asyncHandler');
const servicio = require('../services/pruebas-manejo.service');

const listar = asyncHandler(async (req, res) => {
  res.json(await servicio.listar(matchedData(req, { locations: ['query'] })));
});

const buscarPorId = asyncHandler(async (req, res) => {
  res.json(await servicio.buscarPorId(Number(req.params.id)));
});

const crear = asyncHandler(async (req, res) => {
  res.status(201).json(await servicio.crear(req.body));
});

const reprogramar = asyncHandler(async (req, res) => {
  res.json(await servicio.reprogramar(Number(req.params.id), req.body));
});

const cambiarEstado = asyncHandler(async (req, res) => {
  res.json(await servicio.cambiarEstado(Number(req.params.id), req.body.estado));
});

module.exports = { listar, buscarPorId, crear, reprogramar, cambiarEstado };
