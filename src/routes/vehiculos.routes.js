// Rutas de vehículos: se montan en /api/vehiculos (permisos en config/permisos.js)
// GET /api/vehiculos mantiene id, placa, modelo, anio y contacto_id: Reservas lo sigue usando.
const { Router } = require('express');
const controlador = require('../controllers/vehiculos.controller');
const { idParam, soloCamposPermitidos } = require('../validators/common');
const { reglasVehiculo, reglasFiltrosVehiculos } = require('../validators/vehiculos.validators');
const { CAMPOS_PERMITIDOS } = require('../models/vehiculo.model');
const validar = require('../validators/validar');

const enrutador = Router();
const camposDeVehiculo = soloCamposPermitidos(CAMPOS_PERMITIDOS);

enrutador.get('/', reglasFiltrosVehiculos(), validar, controlador.listar);
enrutador.get('/:id', idParam(), validar, controlador.buscarPorId);
enrutador.get('/:id/historial', idParam(), validar, controlador.historial);
enrutador.post('/', reglasVehiculo(), validar, camposDeVehiculo, controlador.crear);
enrutador.put('/:id', idParam(), reglasVehiculo(true), validar, camposDeVehiculo, controlador.actualizar);
enrutador.delete('/:id', idParam(), validar, controlador.darDeBaja);

module.exports = enrutador;
