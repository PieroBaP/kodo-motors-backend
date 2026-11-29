# Clientes y vehículos (Fase 2)

Explicado simple: un **cliente** es una persona con su celular (el canal de WhatsApp del taller). Un cliente tiene
uno o más **vehículos**. El **historial** de un vehículo junta todo lo que pasó con él: citas, órdenes, pagos y encuestas.

Todas las rutas piden token. Leen: admin, gerente, asesor y técnico. Escriben: admin, gerente y asesor.

## Clientes · `/api/clientes` (tabla `contactos`)

| Método | Ruta | Respuesta | Errores |
|---|---|---|---|
| GET | `/api/clientes?buscar=&incluir_inactivos=` | 200 arreglo | 400 |
| GET | `/api/clientes/:id` | 200 | 404 |
| POST | `/api/clientes` | 201 | 400, 409 |
| PUT | `/api/clientes/:id` (parcial) | 200 | 400, 404, 409 |
| DELETE | `/api/clientes/:id` (baja lógica) | 204 | 404, 409 |

```json
{ "nombre": "María Torres", "telefono": "976543210", "email": "maria@mail.com", "acepta_whatsapp": true }
```

| Regla | Por qué |
|---|---|
| `telefono`: texto de 9 dígitos que empieza en 9, único (también frente a los dados de baja) | Como número se perdería un 0; identifica al cliente en WhatsApp |
| `email` opcional, se guarda en minúsculas | `Maria@Mail.com` y `maria@mail.com` son el mismo correo |
| `acepta_whatsapp` solo `true` o `false` (por defecto `true`) | Es un permiso de contacto: `"true"` o `1` podrían ser un error |
| `buscar` busca en el nombre o el inicio del teléfono (2 a 60 caracteres) | Los `%` y `_` del texto se buscan tal cual, no como comodines |
| No se da de baja con vehículos activos (409) | Quedarían autos sin dueño |

## Vehículos · `/api/vehiculos`

| Método | Ruta | Respuesta | Errores |
|---|---|---|---|
| GET | `/api/vehiculos?placa=&contacto_id=&modelo=&incluir_inactivos=` | 200 arreglo | 400 |
| GET | `/api/vehiculos/:id` | 200 | 404 |
| GET | `/api/vehiculos/:id/historial` | 200 | 404 |
| POST | `/api/vehiculos` | 201 | 400, 404 (cliente), 409 |
| PUT | `/api/vehiculos/:id` (parcial) | 200 | 400, 404, 409 |
| DELETE | `/api/vehiculos/:id` (baja lógica) | 204 | 404, 409 |

```json
{ "placa": "FGH-852", "modelo": "CX-30", "anio": 2025, "color": "Polymetal", "kilometraje": 1200, "contacto_id": 2 }
```

| Regla | Por qué |
|---|---|
| Placa `ABC-123` (empieza con letra), se guarda en mayúsculas, única | Formato de placa peruana; `abc-123` es el mismo auto |
| Modelo de la lista Mazda | Kodo Motors solo atiende Mazda |
| Año de 1990 al año actual + 1 | Se calcula cada vez: no hay que tocar el código en enero |
| El kilometraje **solo sube** (409 si baja) | Un odómetro que retrocede es un error de tipeo o una adulteración |
| El cliente debe existir y estar activo (404) | No se registran autos de clientes dados de baja |
| No se da de baja con citas vigentes u órdenes sin entregar (409) | Hay trabajo en curso |
| Un vehículo dado de baja no puede agendar citas | Reservas revisa que el vehículo esté activo |

`GET /api/vehiculos` sigue devolviendo `id`, `placa`, `modelo`, `anio` y `contacto_id`, los campos que Reservas ya usaba.

## Historial · `GET /api/vehiculos/:id/historial`

```json
{
  "vehiculo": { "id": 1, "placa": "ABC-123", "...": "..." },
  "cliente": { "id": 1, "nombre": "Lucía Ramírez", "...": "..." },
  "resumen": { "citas": 1, "ordenes": 2, "total_pagado": 200, "saldo_pendiente": 240, "puntuacion_promedio": 5 },
  "reservas": [ { "fecha": "2026-10-20", "hora": "09:00", "estado": "confirmada", "sede": "Kodo Surquillo", "servicio": "..." } ],
  "ordenes": [ { "id": 1, "costo": 380, "pagos": [ "..." ], "saldo": 180, "encuesta": { "puntuacion": 5 } } ]
}
```

- Solo los pagos **aprobados** restan del saldo.
- Funciona también para vehículos dados de baja: el historial no se borra.

## Base de datos

`database/04_clientes_vehiculos.sql` agrega `activo` y `updated_at` a `contactos` y `vehiculos`.
En una base que ya existe, ejecútalo una vez en Workbench/Adminer, o usa `npm run bd:reiniciar`.

## Pruebas

- Jest: `tests/integracion/clientes.api.test.js` y `vehiculos.api.test.js` (63 casos).
- Postman: `npm run test:postman:clientes-vehiculos` (definir `adminEmail` y `adminPassword`).
