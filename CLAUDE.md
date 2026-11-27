# kodo-motors-expo-backend

API REST por capas del sistema de gestión Kodo Motors (concesionario y taller Mazda). Consumida por `kodo-motors-expo` (front).
Nace de `jcondori-ucal/kodo-motors-backend` con todo su historial (remoto `upstream`).

## Stack
Node 18+ · Express 5 · mysql2 · express-validator · Jest + Supertest · MySQL 8.4 en Docker.

## Comandos
- `npm run bd:levantar` · `npm run dev` → http://localhost:4000
- `npm test` → Jest (sin base de datos, repositorios simulados)
- `npm run test:postman` → Newman contra la API real

## Arquitectura
ruta → validador → controlador → servicio → repositorio → MySQL. Errores → `middlewares/manejarErrores.js`.
- Regla de negocio solo en el servicio; SQL solo en el repositorio, siempre con `?`.
- Borrado lógico (`activo` / `activa`); transacciones cuando se tocan varias tablas.

## Seguridad
JWT (Bearer) + renovación en cookie HttpOnly. Permisos por recurso en `src/config/permisos.js`; detalle en `docs/SEGURIDAD.md`.
En pruebas: `tests/helpers/sesion.js` (`conRol('admin')`, `comoRol(app)`) y `tests/helpers/entorno.js`.

## Reglas
- Todo módulo nuevo sale con pruebas y carpeta de Postman. Sin pruebas no se da por terminado.
- Secretos solo en `.env`. Nunca contraseñas ni datos personales en logs o respuestas.
- Git: Claude solo edita archivos; el usuario hace commit y push.
- Memoria entre sesiones: `docs/estado.md`. Plan general: `PLAN_DESARROLLO_ERP_KODO_MOTORS.md` (Downloads).
