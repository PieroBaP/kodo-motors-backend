// Reglas de negocio de usuarios (solo admin llega aquí).
const bcrypt = require('bcryptjs');
const usuariosRepository = require('../repositories/usuarios.repository');
const sesionesRepository = require('../repositories/sesiones.repository');
const { aRespuesta } = require('../models/usuario.model');
const { config } = require('../config/entorno');
const { ConflictError, NotFoundError } = require('../middlewares/errors/AppError');

async function listar({ incluirInactivos, limite, desplazamiento }) {
  const filas = await usuariosRepository.findAll({ incluirInactivos, limite, desplazamiento });
  return { usuarios: filas.map(aRespuesta), total: Number(filas[0]?.total_filas ?? filas.length) };
}

async function crear({ nombre, email, password, rol, sede_id }) {
  if (await usuariosRepository.findByEmail(email)) {
    throw new ConflictError('Ya existe un usuario con ese email');
  }
  const passwordHash = await bcrypt.hash(password, config.costoBcrypt());
  return aRespuesta(await usuariosRepository.create({ nombre, email, passwordHash, rol, sede_id }));
}

async function darDeBaja(id, idSolicitante) {
  if (id === idSolicitante) throw new ConflictError('No puedes darte de baja a ti mismo');
  const desactivado = await usuariosRepository.desactivar(id);
  if (!desactivado) throw new NotFoundError(`No existe un usuario activo con id ${id}`);
  // Sin esto, el usuario seguiría renovando su sesión hasta 7 días
  await sesionesRepository.revocarDeUsuario(id);
}

module.exports = { listar, crear, darDeBaja };
