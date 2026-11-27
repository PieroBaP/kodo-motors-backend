// Controlador de órdenes, sus repuestos y sus pagos: lee req, llama al servicio y responde.
// matchedData entrega solo los campos validados y ya limpios (Express 5 no deja modificar req.query).
const { matchedData } = require('express-validator');
const asyncHandler = require('../utils/asyncHandler');
const ordenes = require('../services/ordenes.service');
const ordenRepuestos = require('../services/orden-repuestos.service');
const pagos = require('../services/pagos.service');

const id = (req) => Number(req.params.id);
const cuerpo = (req) => matchedData(req, { locations: ['body'] });

// ---------- Órdenes ----------
const listar = asyncHandler(async (req, res) => {
  const { estado, sede_id, vehiculo_id, placa } = matchedData(req, { locations: ['query'] });
  res.json(await ordenes.listar({ estado, sede_id, vehiculo_id, placa }));
});
const detalle = asyncHandler(async (req, res) => res.json(await ordenes.detalle(id(req))));
const seguimiento = asyncHandler(async (req, res) => {
  res.json(await ordenes.seguimientoPorPlaca(matchedData(req, { locations: ['params'] }).placa));
});
const crear = asyncHandler(async (req, res) => res.status(201).json(await ordenes.crear(cuerpo(req))));
const actualizar = asyncHandler(async (req, res) => res.json(await ordenes.actualizar(id(req), cuerpo(req))));
const cambiarEstado = asyncHandler(async (req, res) => res.json(await ordenes.cambiarEstado(id(req), req.body.estado)));

// ---------- Repuestos de la orden ----------
const listarRepuestos = asyncHandler(async (req, res) => res.json(await ordenRepuestos.listar(id(req))));
const agregarRepuesto = asyncHandler(async (req, res) => {
  res.status(201).json(await ordenRepuestos.agregar(id(req), cuerpo(req)));
});
const quitarRepuesto = asyncHandler(async (req, res) => {
  res.json(await ordenRepuestos.quitar(id(req), Number(req.params.repuestoId)));
});

// ---------- Pagos ----------
const listarPagos = asyncHandler(async (req, res) => res.json(await pagos.listar(id(req))));
const registrarPago = asyncHandler(async (req, res) => res.status(201).json(await pagos.registrar(id(req), cuerpo(req))));
const cambiarEstadoPago = asyncHandler(async (req, res) => {
  res.json(await pagos.cambiarEstado(id(req), Number(req.params.pagoId), req.body.estado));
});

module.exports = {
  listar, detalle, seguimiento, crear, actualizar, cambiarEstado,
  listarRepuestos, agregarRepuesto, quitarRepuesto,
  listarPagos, registrarPago, cambiarEstadoPago,
};
