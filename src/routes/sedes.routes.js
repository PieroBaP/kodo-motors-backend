// Rutas de sedes: se montan en /api/sedes
// Token y rol se revisan antes, en routes/index.js (config/permisos.js): lectura pública, escritura solo admin.
const { Router } = require('express');
const controladorSedes = require('../controllers/sedes.controller');
const { idParam, soloCamposPermitidos } = require('../validators/common');
const validar = require('../validators/validar');
const { reglasSede } = require('../validators/sedes.validators');
const { CAMPOS_PERMITIDOS } = require('../models/sede.model');

const enrutador = Router();

const camposDeSede = soloCamposPermitidos(CAMPOS_PERMITIDOS);

enrutador.get('/', controladorSedes.obtenerSedes);
enrutador.get('/:id', idParam(), validar, controladorSedes.obtenerSedePorId);

enrutador.post('/', reglasSede(), validar, camposDeSede, controladorSedes.registrarSede);
enrutador.put('/:id', idParam(), reglasSede(true), validar, camposDeSede, controladorSedes.modificarSede);
enrutador.delete('/:id', idParam(), validar, controladorSedes.borrarSede);

module.exports = enrutador;
