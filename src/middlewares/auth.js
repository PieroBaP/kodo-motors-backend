// Autenticación y autorización con JWT (Fase 1, reemplaza la llave x-api-key de la Semana 10).
//   401 → falta el token, está vencido o su firma no es válida
//   403 → el token es válido, pero el rol no alcanza
// El rol sale del token firmado por la API, nunca de una cabecera que el cliente pueda inventar.
const { UnauthorizedError, ForbiddenError } = require('./errors/AppError');
const { verificarAcceso } = require('../services/tokens.service');

function leerBearer(req) {
  const cabecera = req.header('authorization') || '';
  const [esquema, token] = cabecera.split(' ');
  return esquema === 'Bearer' && token ? token : null;
}

const autenticar = (req, res, next) => {
  const token = leerBearer(req);
  if (!token) return next(new UnauthorizedError('Falta el token de acceso'));
  try {
    req.usuario = verificarAcceso(token);
    return next();
  } catch (error) {
    return next(error);
  }
};

const autorizar = (...roles) => (req, res, next) => {
  if (!req.usuario) return next(new UnauthorizedError('Falta el token de acceso'));
  return roles.includes(req.usuario.rol)
    ? next()
    : next(new ForbiddenError(`Requiere rol: ${roles.join(' o ')}`));
};

module.exports = { autenticar, autorizar, leerBearer };
