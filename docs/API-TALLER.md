# Taller: órdenes, repuestos y pagos (Fase 3)

Explicado simple: cuando un auto llega al taller se abre una **orden**. La orden avanza por cinco etapas, igual que el
tablero del backoffice. En el camino se le ponen **repuestos**, que salen del almacén, y el cliente **paga**. Solo se
entrega el auto cuando no debe nada.

```
recibido → diagnostico → en_proceso → listo → entregado
```

## Quién puede hacer qué

| Acción | Roles |
|---|---|
| Ver órdenes, mover el tablero, poner o quitar repuestos | admin, gerente, asesor, técnico |
| Abrir y editar una orden | admin, gerente, asesor |
| Ver y registrar pagos | admin, gerente, asesor |
| Reembolsar un pago | admin, gerente |
| Seguimiento por placa (`GET /api/ordenes/placa/:placa`) | **Público**, máx. 30 consultas cada 15 min por IP |

## Órdenes · `/api/ordenes`

| Método | Ruta | Respuesta | Errores |
|---|---|---|---|
| GET | `/api/ordenes?estado=&sede_id=&vehiculo_id=&placa=` | 200 arreglo | 400 |
| GET | `/api/ordenes/:id` | 200 con `repuestos` y `pagos` | 404 |
| POST | `/api/ordenes` | 201 | 400, 404, 409 |
| PUT | `/api/ordenes/:id` (`tecnico`, `diagnostico`) | 200 | 400, 404, 409 |
| PATCH | `/api/ordenes/:id` `{ "estado": "diagnostico" }` | 200 | 400, 404, 409 |
| GET | `/api/ordenes/placa/:placa` (sin token) | 200 | 400, 404, 429 |

```json
{ "reserva_id": 1, "tecnico": "Rosa Díaz", "km_ingreso": 30500, "codigo_promocion": "MAZDA20" }
```

Sin `reserva_id`, se envían `vehiculo_id`, `sede_id` y `servicio_id`.

| Regla | Por qué |
|---|---|
| **El costo lo calcula el servidor**: precio del servicio − promoción + repuestos (enviar `costo` → 400) | Si el cliente mandara el precio, podría poner S/ 1 |
| Nace en `recibido` (enviar `estado` → 400) y avanza **una etapa a la vez**, sin retroceder (409) | El tablero refleja lo que pasó de verdad con el auto |
| **No se entrega con saldo pendiente** (409, dice cuánto falta) | El auto no sale sin pagar |
| Desde una reserva: debe estar `confirmada`; pasa a `atendida` en la **misma transacción** | Si algo falla, ni la orden se crea ni la reserva cambia |
| `km_ingreso` ≥ kilometraje del vehículo (409); el vehículo se actualiza | El odómetro no retrocede |
| Un vehículo no tiene dos órdenes abiertas (409) | Es el mismo auto en el mismo taller |
| Promoción activa, vigente hoy y del mismo servicio (o de todos); el descuento se congela | Precio claro desde el inicio |
| Vehículo, sede y servicio deben estar activos (404) | — |
| Una orden entregada no se edita (409) | Es un registro cerrado |

El **seguimiento público** solo devuelve placa, modelo, etapa, fechas, servicio y sede. Nunca devuelve el nombre o
teléfono del cliente, montos, técnico ni diagnóstico: con la placa basta para consultar.

## Repuestos de la orden · `/api/ordenes/:id/repuestos`

| Método | Ruta | Respuesta | Errores |
|---|---|---|---|
| GET | `/api/ordenes/:id/repuestos` | 200 | 404 |
| POST | `/api/ordenes/:id/repuestos` `{ "repuesto_id": 1, "cantidad": 2 }` | 201 orden completa | 400, 404, 409 |
| DELETE | `/api/ordenes/:id/repuestos/:repuestoId` | 200 orden completa | 404, 409 |

| Regla | Por qué |
|---|---|
| Si no alcanza el stock: 409 y **no se descuenta nada** | Transacción: todo o nada |
| Dos órdenes que piden la última unidad a la vez: **solo una gana** | `SELECT … FOR UPDATE` bloquea la fila del repuesto |
| El repuesto debe ser del modelo del auto o `Todos` (409) | Pastillas de CX-5 no sirven en un Mazda3 |
| El **precio se congela** al agregarlo | Si el almacén sube el precio, la orden no cambia |
| Solo en `recibido`, `diagnostico` o `en_proceso` (409) | En `listo` el trabajo ya terminó |
| Quitar un repuesto devuelve el stock; no se puede si la orden quedaría pagada de más (409) | Primero se reembolsa |
| La base rechaza stock negativo (`CHECK stock >= 0`) | Segunda barrera si la API fallara |

## Pagos · `/api/ordenes/:id/pagos`

| Método | Ruta | Respuesta | Errores |
|---|---|---|---|
| GET | `/api/ordenes/:id/pagos` | 200 | 404 |
| POST | `/api/ordenes/:id/pagos` | 201 | 400, 404, 409 |
| PATCH | `/api/ordenes/:id/pagos/:pagoId` `{ "estado": "aprobado" }` | 200 | 400, 403, 404, 409 |

```json
{ "monto": 200, "metodo": "yape", "codigo_operacion": "YP-123456" }
```

| Regla | Por qué |
|---|---|
| Lo aprobado **nunca supera el costo** (409, dice el saldo) | No se cobra de más |
| `monto` es número con máximo 2 decimales | Céntimos exactos |
| `codigo_operacion` obligatorio salvo en efectivo, único, en mayúsculas | Sirve para conciliar con el banco |
| Se registra `aprobado` (por defecto) o `pendiente`. Un pendiente no cuenta hasta aprobarse | Una transferencia por verificar no es dinero recibido |
| `pendiente → aprobado / rechazado`, `aprobado → reembolsado`; nada más (409) | Un rechazado no revive |
| Reembolsar: solo admin o gerente (403), y no tras la entrega (409) | Devolver dinero es una decisión, no un trámite |
| Dos pagos a la vez que juntos superan el saldo: solo uno pasa | La orden se bloquea mientras se cobra |

## Base de datos

`database/05_taller.sql`:
- agrega la etapa `diagnostico`;
- agrega `reserva_id`, `promocion_id`, `precio_servicio`, `descuento` y `fecha_entrega` a `ordenes_servicio`;
- crea `orden_repuestos`;
- impide el stock negativo.

En una base que ya existe, ejecútalo una vez.

## Pruebas

| Qué | Cómo |
|---|---|
| Jest en memoria (80 casos: reglas, rollback, roles) | `npm test` |
| Concurrencia real contra MySQL/MariaDB (último repuesto, doble pago) | `npm run test:bd` (base levantada y `.env`) |
| Flujo completo reserva → orden → repuestos → pagos → entrega → encuesta | `npm run test:postman:taller` |

"Romper a propósito":
- Quitar la regla de saldo al entregar hace fallar las pruebas.
- Dejar que el asesor reembolse hace fallar las pruebas.
- Quitar el límite de saldo de los pagos hace fallar las pruebas.
- Quitar el `FOR UPDATE` de la orden deja pasar el doble pago, y `test:bd` lo detecta.

## Pendiente con el backoffice

- Al crear una orden, el backoffice envía `costo` y `estado`, y hoy recibe 400. Hay que quitarlos del formulario.
- El backoffice ya trae la etapa `diagnostico`: ahora existe en la base.
