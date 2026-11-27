# Informe · Fase 3: taller (órdenes, repuestos y pagos)

**Fecha:** 2026-11-25 · **Resultado:** terminada y probada contra MariaDB 10.4 (XAMPP).

## Qué se hizo

| Pieza | Archivos |
|---|---|
| Base de datos | `database/05_taller.sql` |
| Transacciones | `src/config/db.js` → `conTransaccion(fn)` |
| Modelos | `src/models/orden.model.js`, `pago.model.js` |
| Repositorios | `src/repositories/ordenes.repository.js`, `orden-repuestos.repository.js`, `pagos.repository.js` |
| Servicios | `src/services/ordenes.service.js`, `orden-repuestos.service.js`, `pagos.service.js` |
| Entrada y rutas | `src/validators/ordenes.validators.js`, `src/controllers/ordenes.controller.js`, `src/routes/ordenes.routes.js` |
| Permisos | `src/config/permisos.js` (ordenes, ordenes_apertura, pagos, reembolsos) |
| Límite del seguimiento público | `src/middlewares/seguridad.js` → `limitadorSeguimiento` |

## Cómo se explica en clase

1. **Transacción = todo o nada.** Abrir una orden desde una reserva toca tres tablas: crea la orden, marca la reserva
   como atendida y sube el kilometraje del auto. Si una de esas tres falla, `ROLLBACK` deshace las otras dos.
   La prueba "ROLLBACK · si algo falla a mitad…" lo demuestra.
2. **`FOR UPDATE` = turno.** Cuando dos asesores piden la última pastilla al mismo tiempo, el primero bloquea la fila
   del repuesto y el segundo espera. Al entrar, el segundo ve stock 0 y recibe 409. La prueba de
   `tests/bd/concurrencia.bd.test.js` lo hace de verdad contra MySQL.
3. **El dinero en céntimos.** `0.1 + 0.2` no es `0.3` en JavaScript, así que el costo y el saldo se comparan
   convertidos a céntimos enteros (`aCentimos`).
4. **El cliente nunca pone el precio.** `costo` se calcula en el servidor y enviarlo es un error 400.

## Pruebas

| Tipo | Resultado |
|---|---|
| Jest (todo el proyecto) | 842 en verde (80 nuevas de la Fase 3) |
| Concurrencia real (`npm run test:bd`) | 2 en verde: último repuesto y doble pago |
| Newman `kodo-taller` (base nueva) | 34 peticiones, 72 aserciones en verde |
| Newman, las 7 colecciones | En verde. `kodo-motor-backend` solo pasa sobre base nueva (datos fijos, pendiente ya anotado) |

"Romper a propósito":

| Cambio | ¿Lo detectan las pruebas? |
|---|---|
| Permitir entregar con saldo | Sí (2 fallan) |
| Dejar que el asesor reembolse | Sí (2 fallan) |
| Quitar el límite de saldo al cobrar | Sí (1 falla) |
| Quitar `FOR UPDATE` de la orden | Sí, `test:bd` deja pasar el doble pago y falla |
| Quitar la revisión de stock del servicio | No, porque la segunda barrera (`UPDATE … WHERE stock >= ?`) sigue frenándolo |

## Decisiones

- **5 etapas** (`diagnostico` incluida) porque así es el tablero del backoffice.
- Rechazar `costo`/`estado` con 400 en vez de ignorarlos: un error visible es mejor que un dato que se pierde en silencio.
- Seguimiento público mínimo y con límite propio: sirve al portal sin exponer a los clientes.
- Reembolso solo antes de entregar: así se cumple siempre que "entregada ⇒ saldo 0". Un reembolso posterior
  necesitaría su propio flujo (nota de crédito).

## Pendiente

- Backoffice: login y quitar `costo`/`estado` del formulario de nueva orden.
- La orden 1 del seed está entregada con saldo 180 (dato heredado de antes de esta regla).
