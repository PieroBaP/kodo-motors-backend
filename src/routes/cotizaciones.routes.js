// Rutas de cotizaciones: se montan en /api/cotizaciones (permisos en config/permisos.js)
// No hay DELETE: una cotización es un documento comercial; se rechaza, no se borra.
const { Router } = require('express');
const controlador = require('../controllers/cotizaciones.controller');
const { idParam, soloCamposPermitidos } = require('../validators/common');
const {
  reglasCrearCotizacion, reglasEditarCotizacion, reglasEstadoCotizacion, reglasFiltrosCotizaciones,
} = require('../validators/cotizaciones.validators');
const { CAMPOS_CREAR, CAMPOS_EDITAR } = require('../models/cotizacion.model');
const validar = require('../validators/validar');

const enrutador = Router();

enrutador.get('/', reglasFiltrosCotizaciones(), validar, controlador.listar);
enrutador.get('/:id', idParam(), validar, controlador.buscarPorId);
enrutador.post('/', reglasCrearCotizacion(), validar, soloCamposPermitidos(CAMPOS_CREAR), controlador.crear);
enrutador.put('/:id', idParam(), reglasEditarCotizacion(), validar, soloCamposPermitidos(CAMPOS_EDITAR), controlador.actualizar);
enrutador.patch('/:id', idParam(), reglasEstadoCotizacion(), validar, soloCamposPermitidos(['estado']), controlador.cambiarEstado);

module.exports = enrutador;
