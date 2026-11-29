// Configuración validada al arrancar: si falta un secreto, la API no inicia (Fase 1).
// Se lee process.env en cada llamada para que las pruebas puedan cambiar valores sin recargar módulos.

const OBLIGATORIAS = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME', 'JWT_SECRET', 'CORS_ORIGINS'];
const LARGO_MINIMO_SECRETO = 32;

/** Devuelve la lista de problemas del entorno (vacía si todo está bien). Nunca incluye valores. */
function validarEntorno(env = process.env) {
  const problemas = OBLIGATORIAS.filter((nombre) => !env[nombre] || !String(env[nombre]).trim())
    .map((nombre) => `Falta ${nombre}`);

  const secreto = env.JWT_SECRET || '';
  if (secreto && secreto.length < LARGO_MINIMO_SECRETO) {
    problemas.push(`JWT_SECRET debe tener al menos ${LARGO_MINIMO_SECRETO} caracteres`);
  }
  if (/secreto|ejemplo|cambiar|changeme/i.test(secreto)) {
    problemas.push('JWT_SECRET parece el texto de ejemplo: genera uno propio');
  }
  if ((env.CORS_ORIGINS || '').split(',').some((origen) => origen.trim() === '*')) {
    problemas.push('CORS_ORIGINS no admite "*": lista los orígenes permitidos separados por coma');
  }
  return problemas;
}

const entero = (valor, porDefecto) => {
  const numero = Number(valor);
  return Number.isInteger(numero) && numero > 0 ? numero : porDefecto;
};

const config = {
  jwtSecreto: () => process.env.JWT_SECRET,
  accesoMinutos: () => entero(process.env.JWT_ACCESO_MINUTOS, 15),
  renovacionDias: () => entero(process.env.JWT_RENOVACION_DIAS, 7),
  costoBcrypt: () => entero(process.env.BCRYPT_COSTO, 12),
  origenesCors: () => (process.env.CORS_ORIGINS || '').split(',').map((o) => o.trim()).filter(Boolean),
  cookieSegura: () => process.env.NODE_ENV === 'production',
  limiteGeneral: () => entero(process.env.LIMITE_PETICIONES, 300),
  limiteLogin: () => entero(process.env.LIMITE_LOGIN, 5),
  limiteSeguimiento: () => entero(process.env.LIMITE_SEGUIMIENTO, 30),
  limiteReservaPublica: () => entero(process.env.LIMITE_RESERVA_PUBLICA, 10),
};

module.exports = { validarEntorno, config, LARGO_MINIMO_SECRETO };
