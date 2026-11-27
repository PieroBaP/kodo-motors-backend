// Lectura mínima de cookies (solo se usa la de renovación; evita una dependencia más).
function leerCookie(req, nombre) {
  const cabecera = req.headers?.cookie;
  if (!cabecera) return null;
  for (const parte of cabecera.split(';')) {
    const [clave, ...resto] = parte.trim().split('=');
    if (clave === nombre) {
      try {
        return decodeURIComponent(resto.join('='));
      } catch {
        return null;
      }
    }
  }
  return null;
}

module.exports = { leerCookie };
