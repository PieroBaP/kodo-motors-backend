// Modelo de vehículo de un cliente.

const MODELOS_MAZDA = Object.freeze(['Mazda2', 'Mazda3', 'CX-3', 'CX-30', 'CX-5', 'CX-50', 'CX-90', 'BT-50', 'MX-5']);

// Placa peruana: tres caracteres (empieza con letra), guion y tres dígitos. Ej.: ABC-123, A1B-234
const FORMATO_PLACA = /^[A-Z][A-Z0-9]{2}-\d{3}$/;

const ANIO_MINIMO = 1990;
const KILOMETRAJE_MAXIMO = 2000000;

const CAMPOS_PERMITIDOS = ['placa', 'modelo', 'anio', 'color', 'kilometraje', 'contacto_id'];

/** El año máximo se calcula en cada uso: un modelo del año siguiente ya puede estar en circulación. */
const anioMaximo = () => new Date().getFullYear() + 1;

function aRespuesta(fila) {
  if (!fila) return null;
  return {
    id: fila.id,
    placa: fila.placa,
    modelo: fila.modelo,
    anio: fila.anio,
    color: fila.color ?? null,
    kilometraje: fila.kilometraje,
    contacto_id: fila.contacto_id,
    activo: Boolean(fila.activo),
  };
}

module.exports = {
  MODELOS_MAZDA,
  FORMATO_PLACA,
  ANIO_MINIMO,
  KILOMETRAJE_MAXIMO,
  CAMPOS_PERMITIDOS,
  anioMaximo,
  aRespuesta,
};
