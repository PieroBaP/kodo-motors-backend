/**
 * Rutas PÚBLICAS del portal de clientes (sin sesión). Se montan en /api/publico.
 *
 *   GET  /api/publico/disponibilidad?sede_id=&fecha=   horas ya tomadas (sin datos de nadie)
 *   POST /api/publico/reservas                         agenda una cita con celular y placa
 *   GET  /api/publico/satisfaccion                     promedio de encuestas (sin comentarios ni datos)
 *
 * Reemplazan a GET /api/vehiculos y GET /api/reservas, que el portal usaba para buscar la placa y las horas
 * ocupadas: esos listados traen datos de todos los clientes y por eso piden sesión.
 */
const { Router } = require('express');
const controlador = require('../controllers/publico.controller');
const { reglasReservaPublica, reglasDisponibilidad } = require('../validators/publico.validators');
const { limitadorReservaPublica } = require('../middlewares/seguridad');
const validar = require('../validators/validar');

const enrutador = Router();

enrutador.get('/disponibilidad', reglasDisponibilidad(), validar, controlador.disponibilidad);
// Reemplaza a GET /api/encuestas en la portada: las encuestas completas traen comentarios y piden sesión
enrutador.get('/satisfaccion', controlador.resumenSatisfaccion);
// Límite bajo: evita que un bot llene la agenda o pruebe placas
enrutador.post('/reservas', limitadorReservaPublica(), reglasReservaPublica(), validar, controlador.reservar);

module.exports = enrutador;
