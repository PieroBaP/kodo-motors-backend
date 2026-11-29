// Rutas de promociones: se montan en /api/promociones (permisos en config/permisos.js)
const { Router } = require('express');
const controlador = require('../controllers/promociones.controller');
const { idParam, soloCamposPermitidos } = require('../validators/common');
const { reglasPromocion, reglasFiltrosPromociones } = require('../validators/promociones.validators');
const { CAMPOS_CREAR, CAMPOS_EDITAR } = require('../models/promocion.model');
const validar = require('../validators/validar');

const enrutador = Router();

enrutador.get('/', reglasFiltrosPromociones(), validar, controlador.listar);
enrutador.get('/:id', idParam(), validar, controlador.buscarPorId);
enrutador.post('/', reglasPromocion(), validar, soloCamposPermitidos(CAMPOS_CREAR), controlador.crear);
enrutador.put('/:id', idParam(), reglasPromocion(true), validar, soloCamposPermitidos(CAMPOS_EDITAR), controlador.actualizar);
enrutador.delete('/:id', idParam(), validar, controlador.desactivar);

module.exports = enrutador;
