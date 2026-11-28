// Rutas de clientes: se montan en /api/clientes (permisos en config/permisos.js)
const { Router } = require('express');
const controlador = require('../controllers/clientes.controller');
const { idParam, soloCamposPermitidos } = require('../validators/common');
const { reglasCliente, reglasFiltrosClientes } = require('../validators/clientes.validators');
const { CAMPOS_PERMITIDOS } = require('../models/cliente.model');
const validar = require('../validators/validar');

const enrutador = Router();
const camposDeCliente = soloCamposPermitidos(CAMPOS_PERMITIDOS);

enrutador.get('/', reglasFiltrosClientes(), validar, controlador.listar);
enrutador.get('/:id', idParam(), validar, controlador.buscarPorId);
enrutador.post('/', reglasCliente(), validar, camposDeCliente, controlador.crear);
enrutador.put('/:id', idParam(), reglasCliente(true), validar, camposDeCliente, controlador.actualizar);
enrutador.delete('/:id', idParam(), validar, controlador.darDeBaja);

module.exports = enrutador;
