// Máquina de estados compartida: cada modelo declara a qué estados puede pasar desde cada uno.
// Ej.: { solicitada: ['confirmada', 'cancelada'], confirmada: ['realizada', 'cancelada'] }
const { ConflictError } = require('../middlewares/errors/AppError');

/** Lanza 409 si el cambio no está permitido. Un estado sin salidas es final. */
function verificarTransicion(transiciones, actual, nuevo, etiqueta) {
  const permitidos = transiciones[actual] || [];
  if (permitidos.length === 0) {
    throw new ConflictError(`${etiqueta} está ${actual} y ya no puede cambiar de estado`);
  }
  if (!permitidos.includes(nuevo)) {
    throw new ConflictError(`${etiqueta} está ${actual}: solo puede pasar a ${permitidos.join(' o ')}`);
  }
}

module.exports = { verificarTransicion };
