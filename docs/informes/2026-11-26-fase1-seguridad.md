# Fase 1 · Seguridad y base común

## Resumen
La API pasó de una llave compartida (`x-api-key`) y un rol que declaraba el cliente (`x-rol`) a inicio de sesión
real: usuarios con contraseña protegida, pases JWT de 15 minutos y permisos por rol en cada recurso.

## Qué se hizo
- Corrección de las 5 pruebas en rojo heredadas del repositorio del curso.
- Tabla de usuarios y sesiones; login, renovación con rotación, cierre de sesión y gestión de usuarios.
- Matriz de permisos aplicada a todas las rutas; lectura pública de sedes, servicios y catálogo.
- helmet, CORS con lista, límites de peticiones, validación del `.env`, logs JSON, paginación y año del catálogo.
- Colecciones de Postman migradas y guía `docs/SEGURIDAD.md`.

## Decisiones y por qué
- **Público solo lo que ve un cliente** (sedes, servicios, catálogo): el portal no puede pedir login para mirar.
- **Cookie HttpOnly para renovar:** un script malicioso en la página no puede robarla.
- **Rotación con detección de reuso:** si roban una cookie, el primer reuso cierra la sesión de ambos.
- **Paginación por cabeceras:** los dos frontends esperan arreglos; así no se rompen.
- **Sin usuarios en los `.sql`:** una contraseña en GitHub sería pública.

## Verificación
- `npm test`: 635 pruebas en verde (553 antes).
- Prueba de "romper a propósito": dar escritura de repuestos al asesor hace fallar la matriz.
- No probado: MySQL real y Newman (sin Docker en la sesión).

## Pendientes
Probar con MySQL real; paginación en SQL para los listados antiguos; reservas desde el portal de clientes.

## Siguiente paso
Fase 2: clientes y vehículos.
