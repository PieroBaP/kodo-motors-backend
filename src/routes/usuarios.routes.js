// Rutas de usuarios: se montan en /api/usuarios (solo admin, ver config/permisos.js)
const { Router } = require('express');
const controlador = require('../controllers/usuarios.controller');
const { idParam } = require('../validators/common');
const { reglasUsuario, reglasFiltrosUsuarios } = require('../validators/auth.validators');
const { reglasPaginacion } = require('../middlewares/paginacion');
const validar = require('../validators/validar');

const enrutador = Router();

enrutador.get('/', reglasFiltrosUsuarios(), reglasPaginacion(), validar, controlador.listar);
enrutador.post('/', reglasUsuario(), validar, controlador.crear);
enrutador.delete('/:id', idParam(), validar, controlador.darDeBaja);

module.exports = enrutador;
