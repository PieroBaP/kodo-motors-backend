# Estado

**Fase:** 4 · comercial (promociones, cotizaciones, pruebas de manejo y recordatorios) — lista y probada contra base real.
Con esto están los 8 servicios del sistema de gestión.

## En curso
Exposición del sábado: `docs/exposicion/GUION-SABADO.md`. Al grupo le tocan **contactos, promociones,
cotizaciones y recordatorios** (pruebas de manejo existe en la API pero no se expone). Manual: `docs/MANUAL.md`.

## Siguiente paso
1. Exposición de los 4 servicios del grupo (puntos extra), con el laboratorio de `kodo-motors-expo` (`/laboratorio`).
2. Sistema de gestión completo con la idea "Hack The Box".
3. Login en el backoffice y quitar `costo`/`estado` de su formulario de orden (hoy recibe 400).
4. Reservas desde el portal de clientes sin sesión.

## Hecho
### 2026-11-26 · Migración
- Repo creado con el historial completo del original (`upstream` = repo del curso, commit `7d5a2da`).
- 5 pruebas heredadas en rojo corregidas: 3 eran errores del código (`incluir_inactivos` sin validar en repuestos,
  `HttpError` con lista vacía marcado como VALIDACION) y 2 eran pruebas mal armadas (mock faltante en DELETE,
  duración mínima de servicio es 15 y no 1).

### 2026-11-26 · Fase 1
- Usuarios (`database/03_seguridad.sql`), login con bcrypt, JWT de 15 min, renovación con rotación en cookie HttpOnly,
  cierre de sesión, `/api/auth/yo`, CRUD básico de usuarios (solo admin).
- `autorizar` lee el rol del token; matriz de permisos en `src/config/permisos.js`. Se quitó `x-api-key`,
  `x-rol` y `/api/prueba-auth`.
- helmet, CORS con lista, límite general (300/15 min) y de login (5 fallidos/15 min), `.env` validado al arrancar,
  logs JSON sin datos personales, paginación `?pagina=&limite=` (máx. 100), año máximo del catálogo = actual + 1.
- Pruebas: 635 en verde (eran 553). Nuevas: matriz rol × recurso, login/renovación/robo de token, usuarios,
  paginación, año del catálogo. "Romper a propósito": dar permiso de escritura de repuestos al asesor hace fallar la matriz.
- Postman: las 5 colecciones usan `Bearer {{accessToken}}` con una carpeta 00 de inicio de sesión.
- Docs: `docs/SEGURIDAD.md`; aviso en los documentos de la EE3 (se conservan como evidencia).

### 2026-11-26 · Fase 2
- `/api/clientes` (sobre `contactos`) y `/api/vehiculos` con CRUD, baja lógica y `GET /api/vehiculos/:id/historial`.
- `database/04_clientes_vehiculos.sql`: columna `activo` en contactos y vehiculos.
- Reservas ya no acepta vehículos dados de baja. Se quitó `lookups.routes.js` (lo reemplaza el nuevo router de vehículos).
- Pruebas: 720 en verde. "Romper a propósito": quitar la regla del kilometraje o la de baja con vehículos hace fallar las pruebas.
- Postman: `postman/kodo-clientes-vehiculos.postman_collection.json`. Docs: `docs/API-CLIENTES-VEHICULOS.md`.

### 2026-11-25 · Prueba contra base real
- XAMPP (MariaDB 10.4, puerto 3300): los 4 `.sql` cargan sin errores. La API usa un usuario `kodo_api` con
  permisos solo sobre `kodo_db` (SELECT/INSERT/UPDATE/DELETE), no `root`.
- Newman: las 6 colecciones en verde (656 aserciones), cada una sobre base recién creada.
- Corregido: el caso 1.5 de `kodo-motors-manejo-errores` llamaba a `/api/prueba-auth` (quitada en la Fase 1);
  ahora usa `/api/auth/yo`.

### 2026-11-25 · Fase 3
- `/api/ordenes` (CRUD + tablero de 5 etapas sin saltos), `/api/ordenes/:id/repuestos` (stock con transacción y
  `FOR UPDATE`, precio congelado, compatibilidad por modelo), `/api/ordenes/:id/pagos` (saldo, código único, reembolso
  solo admin/gerente). Seguimiento público `GET /api/ordenes/placa/:placa` con límite de 30/15 min y sin datos privados.
- Costo = servicio − promoción + repuestos, calculado en el servidor. No se entrega con saldo.
- `database/05_taller.sql`: etapa `diagnostico`, desglose del costo, `orden_repuestos`, `CHECK stock >= 0`.
- `conTransaccion(fn)` en `config/db.js` con reintento ante bloqueo mutuo.
- Pruebas: 842 en verde (80 nuevas en memoria) + 2 de concurrencia real (`npm run test:bd`). "Romper a propósito":
  saldo al entregar, reembolso del asesor, límite de saldo en pagos y quitar `FOR UPDATE` → fallan las pruebas.
- Postman: `postman/kodo-taller.postman_collection.json` (flujo reserva → encuesta, 72 aserciones en verde).
  Docs: `docs/API-TALLER.md`.

### 2026-11-26 · Fase 4
- `/api/promociones` (CRUD, baja lógica), `/api/cotizaciones`, `/api/pruebas-manejo` y `/api/recordatorios`
  (crear, editar, cambiar estado; sin DELETE). Sin migración: las tablas ya existían en `01_schema.sql`.
- Reglas: fechas coherentes en promociones; precio de la cotización tomado del catálogo, una vigente por cliente y auto,
  15 días de validez; sin choques de horario en pruebas de manejo; recordatorio solo por un canal que el cliente acepta.
- `utils/estados.js` (máquina de estados compartida) y `utils/fechas.js`.
- Pruebas: 988 en verde (146 nuevas). "Romper a propósito": 4 reglas, todas detectadas.
- Defecto hallado al probar contra MySQL: la cotización daba 500 porque el repositorio del catálogo devuelve `precioUsd`
  (camelCase) y se leía `precio_usd`. Corregido; el repositorio en memoria ahora imita al real.
- Postman: `postman/kodo-comercial.postman_collection.json` (64 aserciones, repetible). Docs: `docs/API-COMERCIAL.md`.

### 2026-11-27 · Exposición y repos
- Laboratorio en `kodo-motors-expo/laboratorio` con los 4 servicios del grupo: código real por capas y 19 retos contra la API real.
- Guion reescrito por integrante; `docs/MANUAL.md` y `HANDOFF.md` para el equipo y para retomar en la nube.
- Repos en GitHub: `PieroBaP/kodo-motors-expo-backend` y `PieroBaP/kodo-motors-expo` (identidad universitaria).

## Roto / bloqueado
- El backoffice no puede crear órdenes (envía `costo` y `estado`) ni ver nada protegido (no tiene login).

## Decisiones
- Se conserva el historial del repo del curso para mantener la autoría de cada integrante.
- Lectura **pública** de sedes, servicios y catálogo: el portal de clientes los muestra sin iniciar sesión.
- bcryptjs (JS puro) en lugar de argon2: npm 11 bloquea scripts de instalación nativos y el curso usa bcrypt.
- Paginación por cabeceras (el cuerpo sigue siendo un arreglo) para no romper los frontends.
- Los listados antiguos recortan el arreglo en la API; usuarios ya pagina en SQL. Llevarlo a SQL en cada repositorio queda pendiente.
- No se siembra ningún usuario en `.sql`: el admin se crea con `npm run usuarios:crear-admin`.
- Express 5 no deja modificar `req.query`: los filtros ya limpios se leen con `matchedData` (clientes y vehículos).
- `algorithms: ['HS256']` queda explícito aunque jsonwebtoken 9 ya rechaza `alg: none` (defensa en profundidad).
- Órdenes con **5 etapas** (se agregó `diagnostico`): son las columnas del tablero del backoffice.
- El costo de la orden nunca lo envía el cliente: se rechaza con 400 en lugar de ignorarlo, para que el error se vea.
- Seguimiento por placa público pero mínimo (sin cliente, montos, técnico ni diagnóstico).
- El stock se protege dos veces: la revisión del servicio y `UPDATE … WHERE stock >= ?` (más el `CHECK` en la base).

## Pendientes
- `kodo-motor-backend` usa datos fijos: pasa sobre base nueva, pero da 409 si otra colección creó antes la misma
  encuesta o si se corre dos veces. Generar datos únicos como hace la colección de clientes y vehículos.
- Para correr todas las colecciones seguidas en local hace falta `LIMITE_PETICIONES` alto (el límite de 300/15 min las corta).
- ? README general sigue hablando de 61 pruebas y `test-suite.js`.
- `bajo_stock=1` pasa la validación pero el repositorio solo reconoce `'true'`.
- Reservas desde el portal de clientes (sin sesión de personal).

## Cómo probar
1. `.env` desde `.env.example` (generar `JWT_SECRET`).
2. Con Docker: `npm run bd:reiniciar`. Con XAMPP: cargar `database/01` a `05` en orden (phpMyAdmin → Importar, o
   `C:\xampp\mysql\bin\mysql.exe -uroot -P3300`). Si no quieres borrar datos, solo los que falten (`03`, `04`, `05`).
3. `npm run usuarios:crear-admin` y luego `npm run dev`.
4. Postman: definir `adminEmail` y `adminPassword` en el entorno y correr la colección.
5. Concurrencia real: `npm run test:bd` (usa la base del `.env`; crea y borra sus propios datos).

## Cómo retomar
`npm ci && npm test`, luego leer `CLAUDE.md` y `docs/SEGURIDAD.md`.
