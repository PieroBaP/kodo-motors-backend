// Aplicación Express: middlewares globales, rutas y manejo de errores.
// Orden: traza → cabeceras seguras → CORS → límite de peticiones → JSON → registro → rutas → 404 → errores
const express = require('express');
const trazabilidad = require('./middlewares/trazabilidad');
const registroPeticiones = require('./middlewares/registroPeticiones');
const { cabecerasSeguras, corsConLista, limitadorGeneral } = require('./middlewares/seguridad');
const rutas = require('./routes');
const { rutaNoEncontrada, manejarErrores } = require('./middlewares/manejarErrores');

const app = express();

// Detrás de un proxy (Render, Railway) la IP real llega en X-Forwarded-For: la necesita el límite de peticiones
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1);

// 1. Trazabilidad: idTraza y cabecera X-Request-Id en todas las respuestas
app.use(trazabilidad);

// 2. Defensa básica (Fase 1)
app.use(cabecerasSeguras);
app.use(corsConLista);
app.use(limitadorGeneral());

// 3. Cuerpo JSON con límite de 10 KB
app.use(express.json({ limit: '10kb' }));

// 4. Registro estructurado de cada petición
app.use(registroPeticiones);

app.get('/', (req, res) => {
  res.json({
    proyecto: 'Kodo Motors API',
    autenticacion: '/api/auth/login',
    modulos: [
      '/api/sedes',
      '/api/servicios',
      '/api/catalogo',
      '/api/reservas',
      '/api/repuestos',
      '/api/encuestas',
      '/api/clientes',
      '/api/vehiculos',
      '/api/usuarios',
    ],
    salud: '/api/salud',
  });
});

// 5. Rutas de la API
app.use('/api', rutas);

// 6. Ruta no encontrada: 404 con el formato estándar
app.use(rutaNoEncontrada);

// 7. Manejador de errores centralizado (4 parámetros, siempre al final)
app.use(manejarErrores);

module.exports = app;
