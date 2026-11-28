// Controlador de recordatorios: lee req, llama al servicio y responde.
const { matchedData } = require('express-validator');
const asyncHandler = require('../utils/asyncHandler');
const servicio = require('../services/recordatorios.service');

const listar = asyncHandler(async (req, res) => {
  const { estado, vehiculo_id, por_enviar } = matchedData(req, { locations: ['query'] });
  res.json(await servicio.listar({ estado, vehiculo_id, porEnviar: por_enviar === 'true' }));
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
