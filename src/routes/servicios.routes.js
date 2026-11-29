// Rutas de servicios: se montan en /api/servicios
// Token y rol se revisan antes, en routes/index.js (config/permisos.js): lectura pública, escritura solo admin.
const { Router } = require('express');
const controladorServicios = require('../controllers/servicios.controller');
const { idParam, soloCamposPermitidos } = require('../validators/common');
const validar = require('../validators/validar');
const { reglasServicio } = require('../validators/servicios.validators');
const { CAMPOS_PERMITIDOS } = require('../models/servicio.model');

const enrutador = Router();

const camposDeServicio = soloCamposPermitidos(CAMPOS_PERMITIDOS);

enrutador.get('/', controladorServicios.obtenerServicios);
enrutador.get('/:id', idParam(), validar, controladorServicios.obtenerServicioPorId);

enrutador.post('/', reglasServicio(), validar, camposDeServicio, controladorServicios.registrarServicio);
enrutador.put('/:id', idParam(), reglasServicio(true), validar, camposDeServicio, controladorServicios.modificarServicio);
enrutador.delete('/:id', idParam(), validar, controladorServicios.borrarServicio);

module.exports = enrutador;
