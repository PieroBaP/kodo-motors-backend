// Controlador de clientes: lee req, llama al servicio y responde.
const { matchedData } = require('express-validator');
const asyncHandler = require('../utils/asyncHandler');
const servicio = require('../services/clientes.service');

const listar = asyncHandler(async (req, res) => {
  // matchedData: valores ya validados y limpios (en Express 5 req.query no se puede modificar)
  const { buscar, incluir_inactivos } = matchedData(req, { locations: ['query'] });
  res.json(await servicio.listar({ buscar, incluirInactivos: incluir_inactivos === 'true' }));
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

const darDeBaja = asyncHandler(async (req, res) => {
  await servicio.darDeBaja(Number(req.params.id));
  res.status(204).send();
});

module.exports = { listar, buscarPorId, crear, actualizar, darDeBaja };
