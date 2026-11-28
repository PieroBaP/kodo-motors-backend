// Tokens de la API.
//   Acceso: JWT firmado (HS256), vida corta (15 min). Viaja en Authorization: Bearer.
//   Renovación: texto aleatorio opaco (no JWT), vida larga. Viaja en cookie HttpOnly y se guarda hasheado.
const { createHash, randomBytes } = require('crypto');
const jwt = require('jsonwebtoken');
const { config } = require('../config/entorno');
const { UnauthorizedError } = require('../middlewares/errors/AppError');

const EMISOR = 'kodo-motors-api';
const AUDIENCIA = 'kodo-motors';

function firmarAcceso({ id, nombre, rol, sede_id }) {
  const minutos = config.accesoMinutos();
  const token = jwt.sign({ nombre, rol, sede_id }, config.jwtSecreto(), {
    algorithm: 'HS256',
    subject: String(id),
    issuer: EMISOR,
    audience: AUDIENCIA,
    expiresIn: minutos * 60,
  });
  return { token, expiraEnSegundos: minutos * 60 };
}

/** Devuelve { id, nombre, rol, sede_id } o lanza 401. Solo acepta HS256 (evita el ataque "alg: none"). */
function verificarAcceso(token) {
  try {
    const datos = jwt.verify(token, config.jwtSecreto(), {
      algorithms: ['HS256'],
      issuer: EMISOR,
      audience: AUDIENCIA,
    });
    return { id: Number(datos.sub), nombre: datos.nombre, rol: datos.rol, sede_id: datos.sede_id ?? null };
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) throw new UnauthorizedError('El token de acceso venció');
    throw new UnauthorizedError('Token de acceso inválido');
  }
}

const hashToken = (token) => createHash('sha256').update(String(token)).digest('hex');

function generarRenovacion() {
  const token = randomBytes(32).toString('base64url');
  const expiraEn = new Date(Date.now() + config.renovacionDias() * 24 * 60 * 60 * 1000);
  return { token, hash: hashToken(token), expiraEn };
}

module.exports = { firmarAcceso, verificarAcceso, generarRenovacion, hashToken, EMISOR, AUDIENCIA };
