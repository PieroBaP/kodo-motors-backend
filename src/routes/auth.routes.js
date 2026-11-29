// Rutas de sesión: se montan en /api/auth
//   POST /login    → { accessToken, expiraEn, usuario } + cookie de renovación
//   POST /renovar  → rota la cookie y entrega un accessToken nuevo
//   POST /salir    → revoca la sesión y borra la cookie
//   GET  /yo       → datos del usuario del token
const { Router } = require('express');
const controlador = require('../controllers/auth.controller');
const { autenticar } = require('../middlewares/auth');
const { limitadorLogin } = require('../middlewares/seguridad');
const { reglasLogin } = require('../validators/auth.validators');
const validar = require('../validators/validar');

const enrutador = Router();

enrutador.post('/login', limitadorLogin(), reglasLogin(), validar, controlador.iniciarSesion);
enrutador.post('/renovar', controlador.renovarSesion);
enrutador.post('/salir', controlador.cerrarSesion);
enrutador.get('/yo', autenticar, controlador.quienSoy);

module.exports = enrutador;
