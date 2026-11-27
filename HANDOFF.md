# Handoff · kodo-motors-expo-backend

Para retomar en otra sesión (nube o local). Fecha: 2026-11-27.

## Dónde está todo
- API (este repo): `PieroBaP/kodo-motors-expo-backend`, rama `main`. `upstream` = `jcondori-ucal/kodo-motors-backend`.
- Front + laboratorio: `PieroBaP/kodo-motors-expo`, rama `main`. Su `HANDOFF.md` cubre la parte web.
- Los dos repos se esperan como carpetas hermanas (`../kodo-motors-expo`).

## Estado
- Fases 1–4 hechas: los 8 servicios del sistema de gestión existen y están probados.
- Jest: 988 en verde, 2 omitidas (las de concurrencia real, `npm run test:bd`).
- Postman `kodo-comercial`: 64 aserciones en verde contra MariaDB real (XAMPP, puerto 3300).
- Exposición del sábado: `docs/exposicion/GUION-SABADO.md`. Al grupo le tocan contactos, promociones,
  cotizaciones y recordatorios (pruebas de manejo existe en la API pero no se expone). Manual para el equipo: `docs/MANUAL.md`.
- Memoria detallada (decisiones, pendientes, cómo probar): `docs/estado.md`. Reglas del repo: `CLAUDE.md`.

## Para arrancar en la nube
1. `npm ci && npm test` → no necesita base de datos (repositorios simulados con `jest.mock`).
2. Para la API real hace falta MySQL: `npm run bd:levantar` (Docker) o un MySQL/MariaDB con `database/01`–`05` cargados.
3. `.env` desde `.env.example` (no se sube). `DB_PASSWORD` vacío se rechaza; `JWT_SECRET` ≥ 32 caracteres.
4. `npm run usuarios:crear-admin`, luego `npm run dev` (puerto 4000).

## Siguiente paso
1. Sistema de gestión completo con la idea "Hack The Box" (plataforma de retos sobre los 8 servicios).
2. Login en el backoffice y quitar `costo`/`estado` de su formulario de orden (hoy recibe 400).
3. Reservas desde el portal de clientes sin sesión.
4. Deploy (aún no: el usuario quiere solo local por ahora).

## Pendientes conocidos
- Colección `kodo-motor-backend` con datos fijos (409 si se repite).
- `bajo_stock=1` pasa la validación pero el repositorio solo reconoce `'true'`.
- README general desactualizado (habla de 61 pruebas y `test-suite.js`).
- En la PC del usuario: quitar `ADMIN_PASSWORD` del `.env` después de la exposición; el usuario MySQL `kodo`
  perdió sus permisos al repararse `mysql.db` (los de `kodo_api` y `pma` ya se restauraron).

## Reglas que siguen vigentes
- Secretos solo en `.env`; nunca contraseñas en el repo, en los `.sql` ni en logs.
- Todo módulo nuevo sale con pruebas y carpeta de Postman.
- Explicaciones en español y simples.
