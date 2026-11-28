// Modelo de usuario del sistema (personal de Kodo Motors, no clientes).

const ROLES = Object.freeze(['admin', 'gerente', 'asesor', 'tecnico', 'almacen']);

const CAMPOS_PERMITIDOS = ['nombre', 'email', 'password', 'rol', 'sede_id'];

/** Fila de MySQL → respuesta JSON. password_hash NUNCA sale de aquí. */
function aRespuesta(fila) {
  if (!fila) return null;
  return {
    id: fila.id,
    nombre: fila.nombre,
    email: fila.email,
    rol: fila.rol,
    sede_id: fila.sede_id ?? null,
    activo: Boolean(fila.activo),
  };
}

/** Lo mínimo que viaja dentro del token de acceso. */
function aSesion(fila) {
  return { id: fila.id, nombre: fila.nombre, rol: fila.rol, sede_id: fila.sede_id ?? null };
}

module.exports = { ROLES, CAMPOS_PERMITIDOS, aRespuesta, aSesion };
