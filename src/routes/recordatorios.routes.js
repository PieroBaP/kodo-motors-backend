// Rutas de recordatorios: se montan en /api/recordatorios (permisos en config/permisos.js)
// No hay DELETE: un recordatorio se descarta (queda constancia de que se decidió no avisar).
const { Router } = require('express');
const controlador = require('../controllers/recordatorios.controller');
const { idParam, soloCamposPermitidos } = require('../validators/common');
const {
  reglasRecordatorio, reglasEstadoRecordatorio, reglasFiltrosRecordatorios,
} = require('../validators/recordatorios.validators');
const { CAMPOS_CREAR, CAMPOS_EDITAR } = require('../models/recordatorio.model');
const validar = require('../validators/validar');

const enrutador = Router();

enrutador.get('/', reglasFiltrosRecordatorios(), validar, controlador.listar);
enrutador.get('/:id', idParam(), validar, controlador.buscarPorId);
enrutador.post('/', reglasRecordatorio(), validar, soloCamposPermitidos(CAMPOS_CREAR), controlador.crear);
enrutador.put('/:id', idParam(), reglasRecordatorio(true), validar, soloCamposPermitidos(CAMPOS_EDITAR), controlador.actualizar);
enrutador.patch('/:id', idParam(), reglasEstadoRecordatorio(), validar, soloCamposPermitidos(['estado']), controlador.cambiarEstado);

module.exports = enrutador;
