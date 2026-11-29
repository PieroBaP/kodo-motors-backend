// Una línea JSON por petición: método, ruta sin query (la query puede traer datos personales), estado y duración.
const logger = require('../utils/logger');

module.exports = (req, res, next) => {
  const inicio = process.hrtime.bigint();
  res.on('finish', () => {
    logger.info('peticion', {
      idTraza: req.idTraza,
      metodo: req.method,
      ruta: req.baseUrl + (req.route?.path ?? req.path),
      estado: res.statusCode,
      ms: Number((process.hrtime.bigint() - inicio) / 1000000n),
      usuarioId: req.usuario?.id,
    });
  });
  next();
};
