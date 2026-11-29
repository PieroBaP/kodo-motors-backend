// Controlador de promociones: lee req, llama al servicio y responde.
const { matchedData } = require('express-validator');
const asyncHandler = require('../utils/asyncHandler');
const servicio = require('../services/promociones.service');

const listar = asyncHandler(async (req, res) => {
  const { servicio_id, vigentes, incluir_inactivas } = matchedData(req, { locations: ['query'] });
  res.json(await servicio.listar({
    servicio_id, vigentes: vigentes === 'true', incluirInactivas: incluir_inactivas === 'true',
  }));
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

const desactivar = asyncHandler(async (req, res) => {
  await servicio.desactivar(Number(req.params.id));
  res.status(204).send();
});

module.exports = { listar, buscarPorId, crear, actualizar, desactivar };
