# API · Portal público (sin sesión)

Plan v1, Fase 1, punto 1. Para el portal de clientes (`jcondori-ucal/frontend`): el cliente agenda **sin cuenta**,
con su celular y su placa. Ninguna ruta lleva token y ninguna devuelve datos de otros clientes.

## GET `/api/publico/disponibilidad?sede_id=1&fecha=2026-12-03`

Horas ya tomadas (reservas pendientes o confirmadas) de una sede en una fecha.

```json
{ "sede_id": 1, "fecha": "2026-12-03", "ocupadas": ["10:00", "15:30"] }
```

| Estado | Cuándo |
|---|---|
| 200 | Siempre que la sede exista |
| 400 | Falta `sede_id` o `fecha`, o la fecha no existe |
| 404 | La sede no existe o está dada de baja |

## POST `/api/publico/reservas`

```json
{
  "sede_id": 1,
  "servicio_id": 2,
  "fecha": "2026-12-03",
  "hora": "09:00",
  "observacion": "Ruido al frenar",
  "cliente": { "nombre": "Rosa Quispe", "telefono": "933111222", "email": "rosa@correo.pe", "acepta_whatsapp": true },
  "vehiculo": { "placa": "KDO-777", "modelo": "CX-30", "anio": 2023, "kilometraje": 15000 }
}
```

Respuesta 201 (solo la cita, sin datos personales):

```json
{ "id": 41, "estado": "pendiente", "fecha": "2026-12-03", "hora": "09:00",
  "sede": "Kodo Surquillo", "servicio": "Diagnóstico computarizado", "placa": "KDO-777" }
```

### Reglas
| Regla | Respuesta |
|---|---|
| El celular identifica al cliente y la placa al auto: si existen se reutilizan; si no, se crean | 201 |
| Lo que ya existe **no se modifica** (nombre, email, kilometraje): eso lo hace el taller con sesión | — |
| Una placa registrada solo se agenda con el celular de su dueño | 409 (sin revelar de quién es) |
| Placa o celular dados de baja | 409 (contactar al taller) |
| La hora ya está tomada en esa sede | 409 |
| El auto ya tiene cita a esa fecha y hora | 409 |
| Agenda: futura, máximo 30 días, sede abierta ese día, el servicio termina antes del cierre, cada 30 min | 400 |
| Campos de más (`estado`, `cliente.activo`, `vehiculo.contacto_id`…) | 400 |
| Más de 10 reservas en 15 minutos desde la misma IP (`LIMITE_RESERVA_PUBLICA`) | 429 |

- Se revisa todo **antes** de crear nada; cliente, vehículo y reserva se guardan en **una transacción**.
- Dos registros simultáneos del mismo celular o placa: la base (UNIQUE) frena al segundo → 409, no 500.

## GET `/api/publico/satisfaccion`

Promedio de las encuestas para la portada del portal. Solo números: ningún comentario, orden ni técnico.

```json
{ "total": 12, "promedio": 4.7, "recomendarian_pct": 92 }
```

Sin encuestas: `{ "total": 0, "promedio": null, "recomendarian_pct": null }`. `GET /api/encuestas` sigue pidiendo sesión.

## Qué cambió en el portal (Fase 2, rama `feat/portal-reserva-publica`)
Antes el portal llamaba a `GET /api/vehiculos` (para buscar la placa) y `GET /api/reservas` (para las horas ocupadas).
Esos listados traen datos de **todos** los clientes y piden sesión. Ahora usa:
1. Horas ocupadas → `GET /api/publico/disponibilidad`.
2. Reservar → `POST /api/publico/reservas` con `cliente` y `vehiculo` (ya los pide en los pasos 3 y 5).
3. Satisfacción de la portada → `GET /api/publico/satisfaccion` (antes `GET /api/encuestas`, que pide sesión).

## Pruebas
- Jest: `tests/integracion/reservas-publicas.api.test.js` (21) y `satisfaccion-publica.api.test.js` (3).
- Postman: `npm run test:postman:publico` (9 peticiones, 23 aserciones; repetible).
  Para correrla varias veces seguidas, levanta la API con `LIMITE_RESERVA_PUBLICA` alto.
