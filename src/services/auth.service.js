// Casos de uso de la sesión: iniciar, renovar (con rotación) y cerrar.
const { randomUUID } = require('crypto');
const bcrypt = require('bcryptjs');
const usuariosRepository = require('../repositories/usuarios.repository');
const sesionesRepository = require('../repositories/sesiones.repository');
const tokens = require('./tokens.service');
const { aRespuesta, aSesion } = require('../models/usuario.model');
const { UnauthorizedError } = require('../middlewares/errors/AppError');

// Hash de un valor aleatorio descartado. Se compara contra él cuando el email no existe,
// así la respuesta tarda lo mismo y no revela qué emails están registrados.
const HASH_SEÑUELO = '$2b$12$kJXit3BAiXOd6T3r3unU/.g92iQZlFCy7D79.4lPQmr8LiJXDHmrS';
const CREDENCIALES_INVALIDAS = 'Email o contraseña incorrectos';

async function abrirSesion(usuario, familia = randomUUID()) {
  const acceso = tokens.firmarAcceso(aSesion(usuario));
  const renovacion = tokens.generarRenovacion();
  await sesionesRepository.crear({
    usuarioId: usuario.id,
    familia,
    tokenHash: renovacion.hash,
    expiraEn: renovacion.expiraEn,
  });
  return {
    accessToken: acceso.token,
    expiraEn: acceso.expiraEnSegundos,
    usuario: aRespuesta(usuario),
    renovacion: { token: renovacion.token, expiraEn: renovacion.expiraEn },
  };
}

async function iniciarSesion(email, password) {
  const usuario = await usuariosRepository.findByEmail(email);
  const coincide = await bcrypt.compare(password, usuario?.password_hash || HASH_SEÑUELO);
  // Mismo mensaje para email inexistente, contraseña errada o usuario dado de baja
  if (!usuario || !coincide || !usuario.activo) throw new UnauthorizedError(CREDENCIALES_INVALIDAS);
  return abrirSesion(usuario);
}

async function renovarSesion(tokenRenovacion) {
  if (!tokenRenovacion) throw new UnauthorizedError('Falta el token de renovación');
  const sesion = await sesionesRepository.buscarPorHash(tokens.hashToken(tokenRenovacion));
  if (!sesion) throw new UnauthorizedError('Sesión inválida');

  if (sesion.revocada) {
    // Alguien reusó un token ya rotado: puede ser robado. Se cierra toda la familia.
    await sesionesRepository.revocarFamilia(sesion.familia);
    throw new UnauthorizedError('Sesión inválida');
  }
  if (new Date(sesion.expira_en) <= new Date()) throw new UnauthorizedError('La sesión venció');

  const rotada = await sesionesRepository.revocar(sesion.id);
  if (!rotada) {
    await sesionesRepository.revocarFamilia(sesion.familia);
    throw new UnauthorizedError('Sesión inválida');
  }

  const usuario = await usuariosRepository.findById(sesion.usuario_id);
  if (!usuario || !usuario.activo) throw new UnauthorizedError('Sesión inválida');
  return abrirSesion(usuario, sesion.familia);
}

async function cerrarSesion(tokenRenovacion) {
  if (!tokenRenovacion) return;
  const sesion = await sesionesRepository.buscarPorHash(tokens.hashToken(tokenRenovacion));
  if (sesion) await sesionesRepository.revocarFamilia(sesion.familia);
}

module.exports = { iniciarSesion, renovarSesion, cerrarSesion, CREDENCIALES_INVALIDAS };
