# Plan · v1 del sistema de gestión Kodo Motors

Objetivo: una versión que se pueda **presentar a Kodo Motors** y usar con datos reales en una sede piloto.
Fecha: 2026-11-29. Estado de partida: backend con los 8 servicios y 988 pruebas; front y backoffice del curso
sin login ni pantallas para la mitad de los servicios.

## Repos
| Repo | Rol en la v1 |
|---|---|
| `PieroBaP/kodo-motors-expo-backend` | API (este repo). Base de todo. |
| `jcondori-ucal/frontend` | Portal de clientes (reservas, catálogo, mi vehículo). |
| `jcondori-ucal/backoffice` | Pantallas del taller y asesores. |

> **Decisión pendiente (usuario):** el front y el backoffice son del curso. Para la v1, ¿fork en `PieroBaP` o PRs al
> curso? Hasta decidirlo, las fases 2 y 3 se trabajan en forks propios.

## Fase 1 · Backend listo para el portal (1–2 días)
1. ✅ **Reservas sin sesión** desde el portal (2026-11-29, `docs/API-PORTAL-PUBLICO.md`): `POST /api/publico/reservas` y
   `GET /api/publico/disponibilidad`, con límite de peticiones; crea o reutiliza el cliente por teléfono y su vehículo
   por placa. Sin exponer datos de otros clientes.
2. Arreglos conocidos: `bajo_stock=1` en repuestos, paginación en SQL en los listados antiguos, README actualizado.
3. Recuperar contraseña (enlace por email con token de un solo uso y vencimiento corto).
4. Aviso de privacidad y consentimiento al registrar clientes (Ley 29733): campo `acepta_privacidad` y fecha.

**Hecho cuando:** pruebas Jest + carpeta de Postman de cada punto en verde; el portal reserva de punta a punta.

## Fase 2 · Portal de clientes (1–2 días)
1. ✅ Reserva real contra la API (5 pasos) con mensajes de error del backend visibles (2026-11-29).
2. ✅ "Mi vehículo" conectado a `GET /api/ordenes/placa/:placa` (seguimiento público mínimo, sin datos inventados).
3. ✅ Catálogo y sedes desde la API (ya públicos).
4. ✅ La portada usa `GET /api/publico/satisfaccion` (solo el promedio): ya no hay llamadas con 401 en el portal.

> Trabajo en `jcondori-ucal/frontend`, rama local `feat/portal-reserva-publica` (en `Downloads/kodo-originales/frontend`).

**Hecho cuando:** reservar y consultar por placa funcionan sin iniciar sesión, en celular.

## Fase 3 · Backoffice (3–5 días)
1. **Login** (JWT + renovación con cookie) y menú según rol.
2. Formulario de órdenes: dejar de enviar `costo`/`estado` (hoy 400).
3. Pantallas nuevas, en este orden: clientes → vehículos → cotizaciones → promociones → recordatorios →
   pruebas de manejo → pagos → usuarios (solo admin).

**Hecho cuando:** un asesor atiende a un cliente de principio a fin sin Postman.

## Fase 4 · Despliegue (1–2 días)
- Opción por defecto (stack estándar): front y backoffice en Cloudflare Pages; API en un servidor Node con MySQL
  administrado. Alternativa clásica: Railway o Render + MySQL administrado (más simple de operar para un piloto).
- HTTPS, `.env` en el gestor de secretos, copias de seguridad diarias, dominio y CORS con los dominios reales.

**Hecho cuando:** URL pública con HTTPS, backup probado (restaurar una copia) y admin creado en producción.

## Fase 5 · Presentación a Kodo
- Demo con datos de ejemplo: reserva desde el celular → orden en el tablero → pago → entrega → recordatorio.
- Documento corto: qué hace, qué no hace todavía, costo mensual de hosting, siguientes pasos.

## Fuera de la v1 (después)
Facturación electrónica (SUNAT), WhatsApp real (API de Meta), reportes avanzados, app móvil, multiempresa.

## Reglas
- Cada módulo sale con pruebas y Postman. Secretos solo en `.env`. Nada de datos reales en el repo.
