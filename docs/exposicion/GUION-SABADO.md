# Guion · Exposición de nuestros 4 servicios

**Servicios del grupo:** contactos, promociones, cotizaciones y recordatorios.
**Duración:** unos 14 minutos, 3 por integrante y 2 para abrir y cerrar.
**Qué evalúa el profe:** que cada uno **explique su código**. Los retos en vivo solo demuestran que funciona.

Los nombres se reparten como prefieran: el guion usa Integrante 1 a 4, en el mismo orden que las pestañas del laboratorio.

---

## Antes de empezar (5 minutos antes)

1. XAMPP con MySQL encendido.
2. Backend (`kodo-motors-expo-backend`): `npm run dev`. Comprobar http://localhost:4000/api/salud → `"ok": true`.
3. Laboratorio (`kodo-motors-expo`): `npm run dev`, abrir http://localhost:3000/laboratorio y entrar con el admin.
4. VS Code abierto en el backend, con la letra grande (Ctrl + +).
5. **Plan B:** Postman con `postman/kodo-clientes-vehiculos…` (contactos) y `postman/kodo-comercial…` (los otros 3).

**Cómo se usa el laboratorio:** cada integrante abre su pestaña. A la izquierda recorre su código con
"Siguiente capa" (el archivo y las líneas salen arriba; "Qué decir" es el apunte). A la derecha resuelve sus retos:
pulsa **Enviar** y, si la API responde lo esperado, sale la bandera `KODO{…}` con la explicación.

---

## Apertura · Integrante 1 (1 minuto)

> El sistema de Kodo Motors tiene 8 servicios. A nuestro grupo le tocaron 4: **contactos, promociones, cotizaciones
> y recordatorios**. En la base de datos solo existían las tablas; nosotros construimos la API: reglas, validaciones,
> pruebas. Los 4 siguen el mismo molde de capas de la semana 5:

```
petición → ruta → validador → controlador → servicio → repositorio → MySQL
                                     ↑ si algo falla → manejador de errores → 400 / 404 / 409
```

> Cada uno muestra su servicio por ese camino y la regla que lo hace distinto de un CRUD.

---

## Integrante 1 · Contactos (3 minutos)

**La regla:** un teléfono es un cliente, y no se da de baja a quien tiene autos activos.
Este integrante explica las capas con calma; los demás usan el mismo molde y pueden ir más rápido.

| Capa | Archivo y líneas | Qué decir |
|---|---|---|
| Ruta | `src/routes/clientes.routes.js:12-16` | "Las 5 puertas del servicio. Antes del controlador pasan por sus reglas, `validar` y `soloCamposPermitidos`, que rechaza campos que no conocemos." |
| Validador | `src/validators/clientes.validators.js:17-21` | "El portero: celular peruano, 9 dígitos que empiezan en 9. Si no cumple → 400 y ni llega al servicio." (Semana 9) |
| Servicio | `src/services/clientes.service.js:17-26` | "**La regla:** un teléfono, un cliente. Ni el de un cliente dado de baja se reutiliza → 409." |
| Repositorio | `src/repositories/clientes.repository.js:29-33` | "Solo aquí hay SQL. El valor va con `?`: MySQL lo trata como dato, nunca como código. Eso evita la inyección SQL." (Semanas 6 y 7) |
| Servicio | `src/services/clientes.service.js:43-50` | "No se da de baja a un cliente con autos activos: el auto se quedaría sin dueño." |
| Repositorio | `src/repositories/clientes.repository.js:50-53` | "DELETE no borra: pone `activo = 0`. Sus cotizaciones y recordatorios no quedan huérfanos." |

**Retos en vivo:** 201 registra (el email se guarda en minúsculas) → 409 mismo teléfono → 400 teléfono mal escrito →
409 baja de un cliente con auto → 204 baja lógica.
**Frase clave:** "400 = está mal escrito. 409 = está bien escrito, pero choca con lo que ya existe."

---

## Integrante 2 · Promociones (3 minutos)

**La regla:** las fechas tienen sentido (fin después del inicio) y el código no se repite.

| Capa | Archivo y líneas | Qué decir |
|---|---|---|
| Validador | `src/validators/promociones.validators.js:6-12` | "El código es obligatorio y se pasa a mayúsculas: `mazda20` y `MAZDA20` son el mismo." |
| Controlador | `src/controllers/promociones.controller.js:17-19` | "El mesero no decide nada: le pasa los datos al servicio y responde **201 Created**." |
| Servicio | `src/services/promociones.service.js:36-44` | "**La regla:** la fecha de fin no puede ir antes del inicio, ni estar ya vencida." |
| Repositorio | `src/repositories/promociones.repository.js:37-44` | "El INSERT con `?`: los valores viajan aparte del SQL." |
| Servicio | `src/services/promociones.service.js:66-70` | "DELETE desactiva: las órdenes antiguas siguen sabiendo qué promoción usaron." |

**Retos en vivo:** 201 (el código se guarda en mayúsculas) → 400 fechas al revés → 409 código repetido → 204 desactivada.
**Frase clave:** "Cada fecha sola está bien; la regla entre las dos la revisa el servicio."

---

## Integrante 3 · Cotizaciones (3 minutos)

**La regla:** el precio lo pone el servidor desde el catálogo, nunca el cliente.

| Capa | Archivo y líneas | Qué decir |
|---|---|---|
| Validador | `src/validators/cotizaciones.validators.js:6-11` | "Si alguien manda `precio_lista`, `estado` o la fecha → 400. Esos datos no los decide el cliente." |
| Servicio | `src/services/cotizaciones.service.js:41-58` | "**La regla:** el precio se lee del catálogo. Además: el auto debe tener stock y solo hay una cotización vigente por cliente y auto." |
| Modelo | `src/models/cotizacion.model.js:18-20` | "El precio final se calcula en **céntimos**: en JavaScript `0.1 + 0.2` no da `0.3`." |
| Modelo | `src/models/cotizacion.model.js:5-7` | "Vigente pasa a aceptada o rechazada. Esas dos son finales." |
| Utilidad | `src/utils/estados.js:5-14` | "Una sola función revisa los cambios de estado de todos los servicios. Cambio no permitido → 409." |

**Retos en vivo:** 201 (precio del catálogo) → 400 intento de poner el precio → 409 auto sin stock → 200 aceptada →
409 no se puede rechazar una aceptada.

**El defecto que encontramos (cuéntenlo, suma puntos):**
> Las pruebas en memoria pasaban, pero contra MySQL real la cotización daba **500** (`Unknown column 'NaN'`).
> El repositorio del catálogo devuelve `precioUsd` y nosotros leíamos `precio_usd`. Lo corregimos, y los datos de prueba
> ahora imitan al repositorio real. Por eso probamos también contra la base real.

---

## Integrante 4 · Recordatorios y cierre (3 + 1 minutos)

**La regla:** solo por un canal que el cliente aceptó, y nunca dos veces el mismo aviso.

| Capa | Archivo y líneas | Qué decir |
|---|---|---|
| Servicio | `src/services/recordatorios.service.js:29-42` | "**La regla:** si el cliente no aceptó WhatsApp o no tiene email → 409, y el mensaje dice qué canal usar." |
| Servicio | `src/services/recordatorios.service.js:44-58` | "Nunca dos veces lo mismo: un solo recordatorio pendiente por auto y servicio." |
| Modelo | `src/models/recordatorio.model.js:5-9` | "pendiente → enviado → agendado. En cualquier punto se puede descartar." |
| Repositorio | `src/repositories/recordatorios.repository.js:59-65` | "El cambio de estado lleva `AND estado = ?`: si dos personas lo cambian a la vez, solo una gana." |

**Retos en vivo:** 409 WhatsApp sin permiso → 201 por llamada → 409 aviso duplicado → 409 saltarse un paso → 200 enviado.

**Cierre: las pruebas** (Semana 11)
1. Abrir `tests/integracion/recordatorios.api.test.js:54` y leerlo en voz alta: "mando un recordatorio por WhatsApp a
   un cliente que no lo aceptó, espero 409 y que el mensaje lo diga".
2. Correr las pruebas en la terminal del backend; tienen que salir en verde:
   ```powershell
   npm test
   ```
3. **Romper a propósito** (si el profe pide más): "si quito la regla de baja con vehículos, del precio o del WhatsApp,
   fallan las pruebas. Las pruebas protegen cada regla."

---

## Preguntas probables

| Pregunta | Respuesta corta |
|---|---|
| ¿Por qué 409 y no 400? | 400 = el dato está mal escrito. 409 = está bien, pero choca con algo que ya existe (teléfono o código repetido, auto sin stock). |
| ¿Por qué DELETE no borra? | Baja lógica (`activo = 0`): otras tablas apuntan a esa fila; borrarla dejaría datos huérfanos. |
| ¿Por qué no hay DELETE en cotizaciones? | Es un documento comercial: se rechaza y queda el registro. |
| ¿Dónde está el SQL? | Solo en los repositorios. Si mañana cambiamos de base, solo cambia esa capa. |
| ¿Cómo evitan la inyección SQL? | Con `?`: el valor nunca se pega al texto de la consulta. |
| ¿Qué es el login del laboratorio? | JWT (semana 13): la API no responde sin un token válido. |
| ¿Las pruebas usan la base real? | Jest usa datos en memoria (rápido, sin XAMPP). El laboratorio y Postman usan la base real. Hacemos las dos cosas. |

## Cifras para decir

- 4 servicios, 20 rutas (5 cada uno).
- 988 pruebas en verde en Jest para todo el backend.
- Laboratorio: 19 retos contra la API real, todos superados en las pruebas automáticas.
