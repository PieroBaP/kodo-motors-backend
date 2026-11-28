// Rutas de usuarios: se montan en /api/usuarios (solo admin, ver config/permisos.js)
const { Router } = require('express');
const controlador = require('../controllers/usuarios.controller');
const { idParam, soloCamposPermitidos } = require('../validators/common');
const { reglasUsuario, reglasFiltrosUsuarios } = require('../validators/auth.validators');
const { reglasPaginacion } = require('../middlewares/paginacion');
const validar = require('../validators/validar');

const enrutador = Router();

enrutador.get('/', reglasFiltrosUsuarios(), reglasPaginacion(), validar, controlador.listar);
// Campos que acepta el alta: cualquier otro (id, activo, password_hash…) se rechaza con 400
const CAMPOS_USUARIO = ['nombre', 'email', 'password', 'rol', 'sede_id'];

enrutador.post('/', reglasUsuario(), validar, soloCamposPermitidos(CAMPOS_USUARIO), controlador.crear);
enrutador.delete('/:id', idParam(), validar, controlador.darDeBaja);

module.exports = enrutador;
