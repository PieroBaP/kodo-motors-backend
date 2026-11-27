// Rutas de pruebas de manejo: se montan en /api/pruebas-manejo (permisos en config/permisos.js)
// No hay DELETE: una prueba se cancela (queda el registro de que se pidió).
const { Router } = require('express');
const controlador = require('../controllers/pruebas-manejo.controller');
const { idParam, soloCamposPermitidos } = require('../validators/common');
const {
  reglasCrearPrueba, reglasReprogramarPrueba, reglasEstadoPrueba, reglasFiltrosPruebas,
} = require('../validators/pruebas-manejo.validators');
const { CAMPOS_CREAR, CAMPOS_REPROGRAMAR } = require('../models/prueba-manejo.model');
const validar = require('../validators/validar');

const enrutador = Router();

enrutador.get('/', reglasFiltrosPruebas(), validar, controlador.listar);
enrutador.get('/:id', idParam(), validar, controlador.buscarPorId);
enrutador.post('/', reglasCrearPrueba(), validar, soloCamposPermitidos(CAMPOS_CREAR), controlador.crear);
enrutador.put('/:id', idParam(), reglasReprogramarPrueba(), validar, soloCamposPermitidos(CAMPOS_REPROGRAMAR), controlador.reprogramar);
enrutador.patch('/:id', idParam(), reglasEstadoPrueba(), validar, soloCamposPermitidos(['estado']), controlador.cambiarEstado);

module.exports = enrutador;
