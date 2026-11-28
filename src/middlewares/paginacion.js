// Paginación de listados: ?pagina=1&limite=20 (máximo 100).
// El cuerpo sigue siendo un arreglo (no rompe a los frontends); el total viaja en cabeceras:
//   X-Total-Count, X-Pagina, X-Limite
const { query } = require('express-validator');

const LIMITE_POR_DEFECTO = 100;
const LIMITE_MAXIMO = 100;

const reglasPaginacion = () => [
  query('pagina').optional().isInt({ min: 1, max: 100000 }).withMessage('pagina debe ser un entero desde 1').toInt(),
  query('limite').optional().isInt({ min: 1, max: LIMITE_MAXIMO }).withMessage(`limite debe ser un entero de 1 a ${LIMITE_MAXIMO}`).toInt(),
];

function leerPaginacion(consulta = {}) {
  const pagina = Number(consulta.pagina) || 1;
  const limite = Math.min(Number(consulta.limite) || LIMITE_POR_DEFECTO, LIMITE_MAXIMO);
  return { pagina, limite, desplazamiento: (pagina - 1) * limite };
}

function ponerCabeceras(res, { total, pagina, limite }) {
  res.setHeader('X-Total-Count', String(total));
  res.setHeader('X-Pagina', String(pagina));
  res.setHeader('X-Limite', String(limite));
}

/**
 * Para los listados que aún traen todo de la base: recorta el arreglo antes de responder.
 * Pendiente: llevar LIMIT/OFFSET a cada repositorio (usuarios ya lo hace en SQL).
 */
function paginarListado(req, res, next) {
  if (req.method !== 'GET') return next();
  const { pagina, limite, desplazamiento } = leerPaginacion(req.query);
  const jsonOriginal = res.json.bind(res);
  res.json = (cuerpo) => {
    if (!Array.isArray(cuerpo) || res.statusCode >= 400) return jsonOriginal(cuerpo);
    ponerCabeceras(res, { total: cuerpo.length, pagina, limite });
    return jsonOriginal(cuerpo.slice(desplazamiento, desplazamiento + limite));
  };
  return next();
}

module.exports = { reglasPaginacion, leerPaginacion, ponerCabeceras, paginarListado, LIMITE_MAXIMO };
