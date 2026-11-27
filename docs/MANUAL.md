# Manual · Kodo Motors (backend + laboratorio)

Guía corta para ver qué se hizo, levantarlo en tu PC y recorrerlo para la exposición.

## 1. Qué hay

| Repo | Qué es |
|---|---|
| [`kodo-motors-expo-backend`](https://github.com/PieroBaP/kodo-motors-expo-backend) | La API (Express + MySQL). Parte del repo del curso, con todo su historial. |
| [`kodo-motors-expo`](https://github.com/PieroBaP/kodo-motors-expo) | La presentación interactiva (Next.js) y el **laboratorio** de los 4 servicios del grupo. |

## 2. Qué se hizo (por fase)

| Fase | Qué agrega | Dónde mirar |
|---|---|---|
| Migración | Repo propio con el historial del curso; 5 pruebas heredadas en rojo corregidas. | `docs/estado.md` |
| 1 · Seguridad | Login con usuarios reales, JWT de 15 min + renovación en cookie, permisos por rol, helmet, CORS, límites de peticiones. | `docs/SEGURIDAD.md`, `src/config/permisos.js` |
| 2 · Clientes y vehículos | `/api/clientes`, `/api/vehiculos` con baja lógica e historial. | `docs/API-CLIENTES-VEHICULOS.md` |
| 3 · Taller | `/api/ordenes` (tablero de 5 etapas), repuestos con stock en transacción, pagos y seguimiento por placa. | `docs/API-TALLER.md` |
| **4 · Comercial** | **Los 4 servicios que faltaban:** promociones, cotizaciones, pruebas de manejo y recordatorios. | `docs/API-COMERCIAL.md` |

Con la fase 4 quedan los **8 servicios** del sistema: contactos, cotizaciones, promociones, recordatorios, repuestos,
vehículos, órdenes y pruebas de manejo.

### Los 4 servicios del grupo (lo que se expone)

En el repo del curso estos servicios solo existían como **tablas**; la API (reglas, validaciones, pruebas) la hicimos
nosotros: contactos en la fase 2 (`/api/clientes`) y los otros tres en la fase 4.

| Integrante | Servicio | La regla que hay que explicar |
|---|---|---|
| 1 | Contactos (`/api/clientes`) | Un teléfono es un cliente; no se da de baja a quien tiene autos activos. |
| 2 | Promociones | Fechas coherentes (fin después del inicio y no vencida) y código único. |
| 3 | Cotizaciones | El **precio lo pone el servidor** desde el catálogo; una vigente por cliente y auto; 15 días de validez. |
| 4 | Recordatorios | Solo por un canal que el cliente aceptó, y nunca dos veces el mismo aviso. |

Todos siguen el mismo camino: **ruta → validador → controlador → servicio → repositorio → MySQL**.
La regla de negocio vive solo en el **servicio**; el SQL solo en el **repositorio**, siempre con `?`.
Los estados (vigente → aceptada, pendiente → enviado…) usan una máquina compartida: `src/utils/estados.js`.

**Guion por integrante** (archivo y línea exacta, qué decir, demos y preguntas probables):
`docs/exposicion/GUION-SABADO.md`.

### Cifras

- Jest: **988 pruebas en verde** (146 nuevas de la fase 4).
- Postman `kodo-comercial`: 32 peticiones, 64 aserciones.
- Laboratorio: 19 retos (5 + 4 + 5 + 5), probados contra la API real.
- Defecto encontrado al probar contra MySQL real: la cotización daba 500 porque el catálogo devuelve `precioUsd` y se
  leía `precio_usd`. Corregido (buen ejemplo de por qué se prueba contra la base real).

## 3. Levantarlo en tu PC

Necesitas Node 20, XAMPP y los dos repos clonados en la misma carpeta.

### Base de datos (XAMPP)
1. Enciende **MySQL** en el panel de XAMPP. Apágalo siempre con **Stop**, no cerrando la ventana: si se corta de golpe se
   pueden dañar las tablas de permisos.
2. En phpMyAdmin → Importar, carga en orden `database/01` … `database/05`.
3. Crea un usuario MySQL **con contraseña** para la API y dale permisos solo sobre `kodo_db`:
   ```sql
   CREATE USER 'kodo_api'@'localhost' IDENTIFIED BY 'una_contraseña';
   GRANT SELECT, INSERT, UPDATE, DELETE ON kodo_db.* TO 'kodo_api'@'localhost';
   ```

### API (`kodo-motors-expo-backend`)
```powershell
npm ci
copy .env.example .env
```
En `.env` completa `DB_PORT` (el de tu XAMPP, normalmente 3306), `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`
(el comando para generarlo está en el mismo archivo) y `ADMIN_EMAIL` / `ADMIN_PASSWORD`. Luego:
```powershell
npm run usuarios:crear-admin
npm run dev
```
Comprueba en http://localhost:4000/api/salud que diga `"ok": true`.

### Presentación y laboratorio (`kodo-motors-expo`)
```powershell
npm ci
npm run dev
```
- Presentación: http://localhost:3000
- Laboratorio: http://localhost:3000/laboratorio → entra con el `ADMIN_EMAIL` / `ADMIN_PASSWORD` de tu `.env`.

## 4. Cómo usar el laboratorio

1. Al entrar se crea un cliente y un vehículo de prueba.
2. Arriba, una pestaña por servicio (con el número de integrante).
3. **Izquierda:** el código real, capa por capa, con archivo, líneas y "Qué decir".
4. **Derecha:** retos estilo Hack The Box. Editas el JSON, pulsas **Enviar** y, si la API responde lo esperado, aparece la
   bandera `KODO{…}`. Si te trabas: **Pista** o **Cargar solución**.
5. Arriba a la derecha va el marcador (🏁 x/19).

## 5. Probar sin navegador

```powershell
npm test                         # backend: Jest, sin base de datos
npm run test:postman:comercial   # backend: Postman contra la API levantada
```

## 6. Problemas comunes

| Síntoma | Causa | Solución |
|---|---|---|
| La API no arranca | Falta un dato en `.env` o `DB_PASSWORD` vacío | Revisa el mensaje: dice qué variable falta. |
| `/api/salud` da 500 "Access denied" | El usuario MySQL no tiene permisos sobre `kodo_db` | Vuelve a correr el `GRANT` de arriba. |
| El laboratorio no conecta | API apagada o CORS | `npm run dev` en el backend; `CORS_ORIGINS` debe incluir `http://localhost:3000`. |
| La presentación da 500 "Cannot find module" | Caché de Next vieja | Para el servidor, borra la carpeta `.next` y vuelve a `npm run dev`. |
