# Seguridad de la API (Fase 1)

Explicado simple: para entrar, el usuario inicia sesión con email y contraseña. La API le da un **pase de 15 minutos**
(token de acceso) y guarda en el navegador una **llave para pedir otro pase** (token de renovación). Cada petición
lleva el pase; la API mira qué rol dice el pase y decide si deja pasar.

## 1. Iniciar sesión

| Método | Ruta | Qué hace | Respuesta |
|---|---|---|---|
| POST | `/api/auth/login` | `{ email, password }` | 200 `{ accessToken, expiraEn, usuario }` + cookie `kodo_renovacion` |
| POST | `/api/auth/renovar` | Usa la cookie; entrega un pase nuevo y **cambia** la cookie | 200 igual que login · 401 |
| POST | `/api/auth/salir` | Cierra la sesión y borra la cookie | 204 |
| GET | `/api/auth/yo` | Datos del usuario del pase | 200 · 401 |

Cada petición protegida lleva: `Authorization: Bearer <accessToken>`.

```bash
curl -X POST http://localhost:4000/api/auth/login -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@kodo.pe\",\"password\":\"TU_CONTRASEÑA\"}"
curl http://localhost:4000/api/reservas -H "Authorization: Bearer TOKEN_DEL_LOGIN"
```

## 2. Por qué está hecho así

| Decisión | Por qué |
|---|---|
| Contraseñas con **bcrypt** (costo 12) | Es un hash lento con sal: aunque roben la tabla, adivinar cada contraseña cuesta mucho. Nunca se guarda ni se devuelve la contraseña |
| Pase **JWT de 15 min** firmado con `JWT_SECRET` | La API no necesita consultar la base en cada petición. Si se cambia el rol dentro del pase, la firma deja de valer (401) |
| Rol **dentro del pase**, no en una cabecera | Antes `x-rol` lo escribía el cliente: cualquiera se declaraba admin |
| Renovación en **cookie HttpOnly + SameSite=Strict** | El JavaScript de la página no puede leerla (un XSS no la roba) y otro sitio no puede usarla |
| **Rotación** de la renovación | Cada uso entrega una cookie nueva. Si alguien reusa una vieja (posible robo), se cierra toda la sesión |
| En la base solo el **SHA-256** de la renovación | Si se filtra la tabla `sesiones`, los tokens no sirven |
| Mismo mensaje para email inexistente o contraseña errada | No revela qué emails están registrados |
| **Límite de 5 intentos fallidos** de login cada 15 min por IP | Frena la fuerza bruta (429); los inicios correctos no cuentan |
| Límite general de 300 peticiones cada 15 min por IP | Defensa básica ante abuso |
| Límite de 30 consultas de seguimiento por placa cada 15 min por IP | Evita recorrer placas para saber qué autos están en el taller |
| **helmet** | Cabeceras seguras (`nosniff`, sin `X-Powered-By`, etc.) |
| **CORS con lista** (`CORS_ORIGINS`) | Solo los fronts conocidos pueden llamar desde el navegador. `*` no se acepta |
| `.env` validado al arrancar | Si falta `JWT_SECRET` (o es corto o de ejemplo), la API no inicia |
| Logs en JSON con `idTraza` | Sin contraseñas, tokens, emails ni teléfonos (se reemplazan por `[oculto]`) |

## 3. Matriz de permisos

Vive en `src/config/permisos.js`. La prueba `tests/integracion/seguridad.api.test.js` la verifica rol por rol.

| Recurso | Leer | Escribir |
|---|---|---|
| Sedes, servicios | **Público** (portal de clientes) | admin |
| Catálogo | **Público** | admin, gerente, asesor |
| Reservas, clientes, vehículos | admin, gerente, asesor, técnico | admin, gerente, asesor |
| Repuestos | todos los roles | admin, almacén |
| Encuestas | admin, gerente, asesor | admin, gerente, asesor |
| Usuarios | admin | admin |
| Órdenes (ver, mover el tablero, repuestos) | admin, gerente, asesor, técnico | admin, gerente, asesor, técnico |
| Órdenes (abrir y editar) | — | admin, gerente, asesor |
| Pagos de una orden | admin, gerente, asesor | admin, gerente, asesor (reembolsar: admin, gerente) |
| Seguimiento por placa | **Público** (30 consultas / 15 min por IP, sin datos del cliente ni montos) | — |
| Promociones | admin, gerente, asesor | admin, gerente |
| Cotizaciones, pruebas de manejo, recordatorios | admin, gerente, asesor | admin, gerente, asesor |

Orden de las respuestas: **401** (sin pase o pase inválido) → **403** (rol insuficiente) → **400** (datos) → **404/409**.

## 4. Primer administrador

No hay usuarios en los `.sql`: una contraseña en el repositorio sería pública.

1. En el `.env`: `ADMIN_NOMBRE`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (12+ caracteres, letras y números).
2. `npm run usuarios:crear-admin`
3. Borra `ADMIN_PASSWORD` del `.env`.

Si la base ya existía antes de la Fase 1, crea las tablas nuevas una vez: ejecuta `database/03_seguridad.sql`
en Workbench/Adminer, o `npm run bd:reiniciar` (borra los datos de prueba).

## 5. Paginación

Todos los listados aceptan `?pagina=1&limite=20` (máximo 100). El cuerpo sigue siendo un arreglo; el total viaja en
las cabeceras `X-Total-Count`, `X-Pagina` y `X-Limite`.

## 6. Postman

Cada colección empieza con la carpeta **00 · Sesión (JWT)**: inicia sesión y guarda `accessToken`. Define
`adminEmail` y `adminPassword` en tu entorno de Postman (no en la colección, para no subirlos a GitHub).

```bash
npx newman run postman/kodo-sedes-servicios-pruebas.postman_collection.json \
  --env-var adminEmail=TU_EMAIL --env-var adminPassword=TU_CONTRASEÑA
```

## 7. Pendiente (siguientes fases)

- Llevar `LIMIT/OFFSET` a cada repositorio (hoy usuarios pagina en SQL; los demás recortan el arreglo en la API).
- Reservas desde el portal de clientes sin sesión de personal (necesita su propio flujo y límite).
