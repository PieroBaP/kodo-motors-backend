// Configuración: pool de conexiones a MySQL. Las credenciales vienen solo del .env
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3307,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  // DECIMAL llega como número y no como texto
  decimalNumbers: true,
  // TINYINT(1) llega como true / false
  typeCast: (campo, siguiente) => {
    if (campo.type === 'TINY' && campo.length === 1) {
      const valor = campo.string();
      return valor === null ? null : valor === '1';
    }
    return siguiente();
  },
});

async function probarConexion() {
  const [filas] = await pool.query('SELECT DATABASE() AS base, VERSION() AS version');
  return filas[0];
}

// Bloqueos que MySQL resuelve abortando una de las dos transacciones: se reintenta la abortada
const ERRORES_REINTENTABLES = new Set(['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT']);
const INTENTOS_MAXIMOS = 3;

/**
 * Ejecuta `trabajo(conexion)` dentro de una transacción: COMMIT si termina bien, ROLLBACK si lanza error.
 * Todo lo que el trabajo haga con esa conexión se guarda junto o no se guarda nada.
 */
async function conTransaccion(trabajo, intento = 1) {
  const conexion = await pool.getConnection();
  try {
    await conexion.beginTransaction();
    const resultado = await trabajo(conexion);
    await conexion.commit();
    return resultado;
  } catch (error) {
    await conexion.rollback().catch(() => {});
    if (ERRORES_REINTENTABLES.has(error.code) && intento < INTENTOS_MAXIMOS) {
      await new Promise((listo) => setTimeout(listo, 25 * 2 ** intento));
      return conTransaccion(trabajo, intento + 1);
    }
    throw error;
  } finally {
    conexion.release();
  }
}

module.exports = { pool, probarConexion, conTransaccion };
