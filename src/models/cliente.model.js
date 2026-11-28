// Modelo de cliente (tabla contactos). Los datos personales no se registran en logs.

const CAMPOS_PERMITIDOS = ['nombre', 'telefono', 'email', 'acepta_whatsapp'];

function aRespuesta(fila) {
  if (!fila) return null;
  return {
    id: fila.id,
    nombre: fila.nombre,
    telefono: fila.telefono,
    email: fila.email ?? null,
    acepta_whatsapp: Boolean(fila.acepta_whatsapp),
    activo: Boolean(fila.activo),
  };
}

module.exports = { CAMPOS_PERMITIDOS, aRespuesta };
