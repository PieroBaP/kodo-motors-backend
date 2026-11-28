// Tokens de prueba firmados con el mismo servicio que usa la API.
const { firmarAcceso } = require('../../src/services/tokens.service');

const ID_POR_ROL = { admin: 1, gerente: 2, asesor: 3, tecnico: 4, almacen: 5 };

function tokenDe(rol, datos = {}) {
  return firmarAcceso({ id: ID_POR_ROL[rol] ?? 99, nombre: `Usuario ${rol}`, rol, sede_id: 1, ...datos }).token;
}

/** Cabeceras para .set(): conRol('admin') → { Authorization: 'Bearer ...' } */
const conRol = (rol, datos) => ({ Authorization: `Bearer ${tokenDe(rol, datos)}` });

/**
 * Cliente de Supertest con sesión iniciada: comoRol(app, 'admin').get('/api/...').
 * Para las pruebas de reglas de negocio, donde la seguridad no es lo que se prueba.
 */
function comoRol(app, rol = 'admin') {
  const request = require('supertest');
  const cabeceras = conRol(rol);
  const metodo = (nombre) => (ruta) => request(app)[nombre](ruta).set(cabeceras);
  return { get: metodo('get'), post: metodo('post'), put: metodo('put'), patch: metodo('patch'), delete: metodo('delete') };
}

module.exports = { tokenDe, conRol, comoRol, ID_POR_ROL };
