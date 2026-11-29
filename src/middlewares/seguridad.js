// Defensa básica: cabeceras seguras, CORS con lista de orígenes y límites de peticiones.
const helmet = require('helmet');
const cors = require('cors');
const { rateLimit } = require('express-rate-limit');
const { config } = require('../config/entorno');
const { AppError } = require('./errors/AppError');

const demasiadas = (mensaje) => (req, res, next) => next(new AppError(429, 'DEMASIADAS_PETICIONES', mensaje));

const cabecerasSeguras = helmet();

// credentials: true permite la cookie de renovación; por eso el origen NUNCA puede ser '*'
const corsConLista = cors({
  origin: (origen, listo) => {
    // Sin cabecera Origin (Postman, curl, servidor a servidor): CORS no aplica
    if (!origen || config.origenesCors().includes(origen)) return listo(null, true);
    return listo(null, false);
  },
  credentials: true,
  exposedHeaders: ['X-Request-Id', 'X-Total-Count', 'X-Pagina', 'X-Limite'],
});

const limitadorGeneral = () =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.limiteGeneral(),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: demasiadas('Demasiadas peticiones. Intenta en unos minutos'),
  });

// Solo cuenta los intentos fallidos: frena la fuerza bruta sin castigar a quien entra bien
const limitadorLogin = () =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.limiteLogin(),
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: demasiadas('Demasiados intentos de inicio de sesión. Intenta en 15 minutos'),
  });

// Seguimiento público por placa: un límite bajo evita que alguien recorra placas para ver quién está en el taller
const limitadorSeguimiento = () =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.limiteSeguimiento(),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: demasiadas('Demasiadas consultas de seguimiento. Intenta en 15 minutos'),
  });

// Reserva pública del portal: pocas por IP; una familia agenda 1 o 2 citas, un bot cientos
const limitadorReservaPublica = () =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.limiteReservaPublica(),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: demasiadas('Demasiadas reservas desde esta conexión. Intenta en 15 minutos o llama al taller'),
  });

module.exports = {
  cabecerasSeguras, corsConLista, limitadorGeneral, limitadorLogin, limitadorSeguimiento, limitadorReservaPublica,
};
