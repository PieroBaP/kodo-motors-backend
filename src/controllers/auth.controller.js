// Controlador de sesión. El token de renovación viaja SOLO en una cookie HttpOnly:
// JavaScript del navegador no puede leerlo, así un XSS no se lo roba.
const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/auth.service');
const { leerCookie } = require('../utils/cookies');
const { config } = require('../config/entorno');

const COOKIE_RENOVACION = 'kodo_renovacion';
const RUTA_COOKIE = '/api/auth';

const opcionesCookie = () => ({
  httpOnly: true,
  secure: config.cookieSegura(),
  sameSite: 'strict',
  path: RUTA_COOKIE,
});

function responderSesion(res, sesion, estado = 200) {
  res.cookie(COOKIE_RENOVACION, sesion.renovacion.token, { ...opcionesCookie(), expires: sesion.renovacion.expiraEn });
  res.setHeader('Cache-Control', 'no-store');
  res.status(estado).json({ accessToken: sesion.accessToken, expiraEn: sesion.expiraEn, usuario: sesion.usuario });
}

const iniciarSesion = asyncHandler(async (req, res) => {
  responderSesion(res, await authService.iniciarSesion(req.body.email, req.body.password));
});

const renovarSesion = asyncHandler(async (req, res) => {
  responderSesion(res, await authService.renovarSesion(leerCookie(req, COOKIE_RENOVACION)));
});

const cerrarSesion = asyncHandler(async (req, res) => {
  await authService.cerrarSesion(leerCookie(req, COOKIE_RENOVACION));
  res.clearCookie(COOKIE_RENOVACION, opcionesCookie());
  res.status(204).send();
});

const quienSoy = (req, res) => res.json(req.usuario);

module.exports = { iniciarSesion, renovarSesion, cerrarSesion, quienSoy, COOKIE_RENOVACION };
