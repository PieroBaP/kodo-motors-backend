// Matriz de permisos por recurso (plan, sección 6). Un solo lugar para leerla y cambiarla.
// Decisión: sedes, servicios y catálogo se LEEN sin sesión porque el portal de clientes los muestra.
// Toda escritura y todo lo demás exige token y rol.
const { autenticar, autorizar } = require('../middlewares/auth');

const PUBLICO = 'publico';
// Taller: quienes trabajan con las órdenes. Atención: quienes las abren y cobran
const TALLER = Object.freeze(['admin', 'gerente', 'asesor', 'tecnico']);
const ATENCION = Object.freeze(['admin', 'gerente', 'asesor']);

const PERMISOS = Object.freeze({
  sedes: { leer: PUBLICO, escribir: ['admin'] },
  servicios: { leer: PUBLICO, escribir: ['admin'] },
  catalogo: { leer: PUBLICO, escribir: ['admin', 'gerente', 'asesor'] },
  reservas: { leer: ['admin', 'gerente', 'asesor', 'tecnico'], escribir: ['admin', 'gerente', 'asesor'] },
  repuestos: { leer: ['admin', 'gerente', 'asesor', 'tecnico', 'almacen'], escribir: ['admin', 'almacen'] },
  encuestas: { leer: ['admin', 'gerente', 'asesor'], escribir: ['admin', 'gerente', 'asesor'] },
  clientes: { leer: ['admin', 'gerente', 'asesor', 'tecnico'], escribir: ['admin', 'gerente', 'asesor'] },
  vehiculos: { leer: ['admin', 'gerente', 'asesor', 'tecnico'], escribir: ['admin', 'gerente', 'asesor'] },
  usuarios: { leer: ['admin'], escribir: ['admin'] },
  // Fase 3. El técnico mueve el tablero y pone repuestos; abrir órdenes y cobrar es de atención.
  // El seguimiento por placa (GET /api/ordenes/placa/:placa) es público: ver routes/index.js
  ordenes: { leer: TALLER, escribir: TALLER },
  ordenes_apertura: { leer: TALLER, escribir: ATENCION },
  pagos: { leer: ATENCION, escribir: ATENCION },
  reembolsos: { leer: ATENCION, escribir: ['admin', 'gerente'] },
  // Fase 4. Lo comercial (cotizar, pruebas de manejo, avisar al cliente) es de atención;
  // las promociones las crea gerencia porque mueven precios.
  promociones: { leer: ATENCION, escribir: ['admin', 'gerente'] },
  cotizaciones: { leer: ATENCION, escribir: ATENCION },
  pruebas_manejo: { leer: ATENCION, escribir: ATENCION },
  recordatorios: { leer: ATENCION, escribir: ATENCION },
});

const esLectura = (metodo) => metodo === 'GET' || metodo === 'HEAD';

/** Middleware que aplica la matriz: 401 sin token, 403 sin rol, y deja pasar lo público. */
function proteger(recurso) {
  const regla = PERMISOS[recurso];
  if (!regla) throw new Error(`Recurso sin permisos definidos: ${recurso}`);

  return (req, res, next) => {
    const roles = esLectura(req.method) ? regla.leer : regla.escribir;
    if (roles === PUBLICO) return next();
    return autenticar(req, res, (error) => (error ? next(error) : autorizar(...roles)(req, res, next)));
  };
}

module.exports = { PERMISOS, PUBLICO, proteger };
