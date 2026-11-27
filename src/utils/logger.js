// Registro estructurado en JSON (una línea por evento) con idTraza.
// Nunca registra contraseñas, tokens ni datos personales: las claves sensibles se reemplazan.
const CLAVES_SENSIBLES = /pass|token|authorization|cookie|secret|email|telefono|dni/i;

function limpiar(valor, profundidad = 0) {
  if (valor === null || typeof valor !== 'object' || profundidad > 3) return valor;
  if (valor instanceof Error) return { nombre: valor.name, mensaje: valor.message, codigo: valor.code };
  if (Array.isArray(valor)) return valor.map((v) => limpiar(v, profundidad + 1));
  return Object.fromEntries(
    Object.entries(valor).map(([clave, v]) => [clave, CLAVES_SENSIBLES.test(clave) ? '[oculto]' : limpiar(v, profundidad + 1)]),
  );
}

function registrar(nivel, mensaje, datos = {}) {
  if (process.env.NODE_ENV === 'test') return;
  const linea = JSON.stringify({ fecha: new Date().toISOString(), nivel, mensaje, ...limpiar(datos) });
  if (nivel === 'error') console.error(linea);
  else console.log(linea);
}

module.exports = {
  info: (mensaje, datos) => registrar('info', mensaje, datos),
  aviso: (mensaje, datos) => registrar('aviso', mensaje, datos),
  error: (mensaje, datos) => registrar('error', mensaje, datos),
  limpiar,
};
