# Comercial: promociones, cotizaciones, pruebas de manejo y recordatorios (Fase 4)

Explicado simple: son los 4 servicios que faltaban para completar el sistema de gestión. Todos siguen el mismo camino
de capas (ruta → validador → controlador → servicio → repositorio) y cada uno tiene una regla de negocio principal.

Permisos: ver, crear y cambiar estado lo pueden hacer admin, gerente y asesor. **Crear o editar promociones** solo
admin y gerente.

## Promociones · `/api/promociones`

| Método | Ruta | Respuesta | Errores |
|---|---|---|---|
| GET | `/api/promociones?vigentes=true&servicio_id=&incluir_inactivas=true` | 200 | 400 |
| GET | `/api/promociones/:id` | 200 | 404 |
| POST | `/api/promociones` | 201 | 400, 404, 409 |
| PUT | `/api/promociones/:id` (todo menos `codigo`) | 200 | 400, 404 |
| DELETE | `/api/promociones/:id` (desactiva) | 204 | 404 |

```json
{ "codigo": "verano25", "descripcion": "25 % en alineamiento", "servicio_id": 4, "descuento_pct": 25,
  "fecha_inicio": "2026-12-01", "fecha_fin": "2027-01-31" }
```

| Regla | Error |
|---|---|
| **La fecha de fin no puede ser antes del inicio, ni estar ya en el pasado** | 400 |
| Código único (también entre desactivadas), 3 a 20 letras o números, se guarda en mayúsculas | 409 / 400 |
| Descuento entero de 1 a 100 | 400 |
| `servicio_id: null` = vale para todos los servicios; si se envía, el servicio debe existir | 404 |
| DELETE desactiva y no borra: las órdenes guardan qué promoción usaron | — |

## Cotizaciones · `/api/cotizaciones`

| Método | Ruta | Respuesta | Errores |
|---|---|---|---|
| GET | `/api/cotizaciones?estado=&contacto_id=` | 200 | 400 |
| GET | `/api/cotizaciones/:id` | 200 | 404 |
| POST | `/api/cotizaciones` | 201 | 400, 404, 409 |
| PUT | `/api/cotizaciones/:id` (`descuento_pct`, `forma_pago`) | 200 | 400, 404, 409 |
| PATCH | `/api/cotizaciones/:id` `{ "estado": "aceptada" }` | 200 | 400, 404, 409 |

```json
{ "contacto_id": 3, "catalogo_id": 4, "descuento_pct": 5, "forma_pago": "credito" }
```

| Regla | Error |
|---|---|
| **El precio sale del catálogo**: enviar `precio_lista` da error | 400 |
| Una sola cotización vigente por cliente y auto | 409 |
| El auto debe tener stock y estar activo | 409 / 404 |
| Descuento de 0 a 10 % con máximo 2 decimales; formas de pago: contado, crédito o leasing | 400 |
| Vale 15 días (`valida_hasta`); vencida no se acepta ni se edita (sí se puede rechazar) | 409 |
| `vigente → aceptada / rechazada`; aceptada y rechazada son finales | 409 |
| Sin DELETE: un documento comercial se rechaza, no se borra | — |

## Pruebas de manejo · `/api/pruebas-manejo`

| Método | Ruta | Respuesta | Errores |
|---|---|---|---|
| GET | `/api/pruebas-manejo?fecha=&sede_id=&estado=&contacto_id=` | 200 | 400 |
| GET | `/api/pruebas-manejo/:id` | 200 | 404 |
| POST | `/api/pruebas-manejo` | 201 | 400, 404, 409 |
| PUT | `/api/pruebas-manejo/:id` (reprogramar `fecha`, `hora`) | 200 | 400, 404, 409 |
| PATCH | `/api/pruebas-manejo/:id` `{ "estado": "confirmada" }` | 200 | 400, 404, 409 |

```json
{ "catalogo_id": 2, "sede_id": 1, "contacto_id": 2, "fecha": "2026-12-03", "hora": "11:00", "licencia": "Q99887766" }
```

| Regla | Error |
|---|---|
| **El mismo auto no tiene dos pruebas en la misma sede, fecha y hora**, y el cliente no tiene dos a la vez | 409 |
| Futura, máximo 30 días de anticipación, no en domingo si la sede no abre, y la hora completa cabe en el horario | 400 |
| Licencia: una letra y 8 dígitos (`Q12345678`) | 400 |
| `solicitada → confirmada → realizada`, o `cancelada`; realizada solo después de la hora | 409 |
| Una cancelada libera el horario y ya no se reprograma | 409 |

## Recordatorios · `/api/recordatorios`

| Método | Ruta | Respuesta | Errores |
|---|---|---|---|
| GET | `/api/recordatorios?estado=&vehiculo_id=&por_enviar=true` | 200 | 400 |
| GET | `/api/recordatorios/:id` | 200 | 404 |
| POST | `/api/recordatorios` | 201 | 400, 404, 409 |
| PUT | `/api/recordatorios/:id` (`fecha_programada`, `canal`, `nota`) | 200 | 400, 404, 409 |
| PATCH | `/api/recordatorios/:id` `{ "estado": "enviado" }` | 200 | 400, 404, 409 |

```json
{ "vehiculo_id": 1, "servicio_id": 5, "fecha_programada": "2026-12-05", "canal": "whatsapp", "nota": "Batería con 3 años" }
```

| Regla | Error |
|---|---|
| **Solo por un canal que el cliente puede recibir**: WhatsApp si lo aceptó, email si lo tiene | 409 |
| Un solo recordatorio pendiente por vehículo y servicio | 409 |
| Fecha programada de hoy en adelante; vehículo activo y servicio existente | 400 / 404 |
| `pendiente → enviado → agendado`, o `descartado`; solo se edita mientras está pendiente | 409 |
| `?por_enviar=true` = pendientes cuya fecha ya llegó (la lista de trabajo del día) | — |

## Pruebas

| Qué | Cómo |
|---|---|
| Jest en memoria (102 de reglas y 44 de permisos) | `npm test` |
| Postman contra MySQL real (32 peticiones, 64 aserciones; genera sus propios datos) | `npm run test:postman:comercial` |

"Romper a propósito": quitar la regla de choque de horario, dejar que el precio valga 1, quitar la revisión de WhatsApp o
la de fechas al revés hace fallar las pruebas.

No necesita migración: las 4 tablas ya estaban en `database/01_schema.sql`.
