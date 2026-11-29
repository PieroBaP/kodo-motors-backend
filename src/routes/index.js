// Enrutador principal: monta cada recurso bajo /api con su regla de permisos (config/permisos.js).
// Orden en cada petición: token (401) → rol (403) → validación (400) → controlador (404 / 409)
const { Router } = require('express');
const { revisarSalud } = require('../controllers/salud.controller');
const { proteger } = require('../config/permisos');
const { reglasPaginacion, paginarListado } = require('../middlewares/paginacion');
const validar = require('../validators/validar');
const rutasAuth = require('./auth.routes');
const rutasUsuarios = require('./usuarios.routes');
const rutasSedes = require('./sedes.routes');
const rutasServicios = require('./servicios.routes');
const rutasCatalogo = require('./catalogo.routes');
const rutasReservas = require('./reserva.routes');
const rutasRepuestos = require('./repuestos.routes');
const rutasEncuestas = require('./encuestas.routes');
const rutasClientes = require('./clientes.routes');
const rutasVehiculos = require('./vehiculos.routes');
const rutasOrdenes = require('./ordenes.routes');
const rutasPromociones = require('./promociones.routes');
const rutasCotizaciones = require('./cotizaciones.routes');
const rutasPruebasManejo = require('./pruebas-manejo.routes');
const rutasRecordatorios = require('./recordatorios.routes');
const rutasPublico = require('./publico.routes');
const { reglasPlaca } = require('../validators/ordenes.validators');
const { seguimiento } = require('../controllers/ordenes.controller');
const { limitadorSeguimiento } = require('../middlewares/seguridad');

const enrutador = Router();

/** Ejecuta una cadena de middlewares solo en GET (los listados); el resto de métodos sigue de largo. */
const soloEnGet = (cadena) => (req, res, next) => {
  if (req.method !== 'GET') return next();
  const pendientes = [...cadena];
  const siguiente = (error) => {
    if (error) return next(error);
    const paso = pendientes.shift();
    return paso ? paso(req, res, siguiente) : next();
  };
  return siguiente();
};

enrutador.get('/salud', revisarSalud);
enrutador.use('/auth', rutasAuth);
// Portal de clientes sin sesión: reservar y ver horas ocupadas (Plan v1, Fase 1). Nunca devuelve datos de otros clientes
enrutador.use('/publico', rutasPublico);

// Todos los listados aceptan ?pagina=&limite= (máximo 100)
enrutador.use(soloEnGet([...reglasPaginacion(), validar, paginarListado]));

enrutador.use('/usuarios', proteger('usuarios'), rutasUsuarios);
enrutador.use('/sedes', proteger('sedes'), rutasSedes);
enrutador.use('/servicios', proteger('servicios'), rutasServicios);
enrutador.use('/catalogo', proteger('catalogo'), rutasCatalogo);
enrutador.use('/reservas', proteger('reservas'), rutasReservas);
enrutador.use('/repuestos', proteger('repuestos'), rutasRepuestos);
enrutador.use('/encuestas', proteger('encuestas'), rutasEncuestas);
enrutador.use('/clientes', proteger('clientes'), rutasClientes);
enrutador.use('/vehiculos', proteger('vehiculos'), rutasVehiculos);

// Público ("Mi Vehículo" del portal): va antes del montaje protegido para responder sin token.
// Solo devuelve la etapa del auto, nunca datos del cliente ni montos (models/orden.model.js → aSeguimiento)
enrutador.get('/ordenes/placa/:placa', limitadorSeguimiento(), reglasPlaca(), validar, seguimiento);
enrutador.use('/ordenes', proteger('ordenes'), rutasOrdenes);

// Fase 4
enrutador.use('/promociones', proteger('promociones'), rutasPromociones);
enrutador.use('/cotizaciones', proteger('cotizaciones'), rutasCotizaciones);
enrutador.use('/pruebas-manejo', proteger('pruebas_manejo'), rutasPruebasManejo);
enrutador.use('/recordatorios', proteger('recordatorios'), rutasRecordatorios);

module.exports = enrutador;
