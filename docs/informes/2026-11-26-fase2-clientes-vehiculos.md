# Fase 2 · Clientes y vehículos

## Resumen
El sistema ya registra clientes y sus vehículos, y muestra el historial completo de cada auto: citas, órdenes,
pagos y encuestas, con el saldo pendiente calculado.

## Qué se hizo
- `/api/clientes` y `/api/vehiculos`: crear, listar con filtros, ver, editar y dar de baja (lógica).
- `GET /api/vehiculos/:id/historial` con resumen (citas, órdenes, total pagado, saldo, puntuación promedio).
- Migración `04_clientes_vehiculos.sql`; Reservas ya no acepta vehículos dados de baja.
- Colección de Postman y documento `docs/API-CLIENTES-VEHICULOS.md`.

## Decisiones y por qué
- **Teléfono como texto y solo celular (9…):** es el canal de WhatsApp; como número se perdería un 0.
- **Kilometraje solo sube:** un odómetro que retrocede es un error o una adulteración.
- **Historial también de vehículos dados de baja:** el historial es del negocio, no se borra.
- **`GET /api/vehiculos` conserva sus campos:** Reservas y el portal ya lo usan.

## Verificación
- `npm test`: 720 en verde (635 antes de la fase). 63 casos nuevos de clientes y vehículos.
- Romper a propósito la regla del kilometraje o la de baja con vehículos hace fallar las pruebas.
- No probado: MySQL real y Newman.

## Pendientes
Probar con MySQL real. Revisar si otros módulos dependen de sanitizar `req.query` (en Express 5 no se aplica).

## Siguiente paso
Fase 3: órdenes, repuestos de la orden y pagos.
