# Guion · Exposición de los 4 servicios nuevos

**Duración:** unos 14 minutos, 3 por integrante y 2 para abrir y cerrar.
**Qué evalúa el profe:** que cada uno **explique su código**. Postman y las pruebas solo demuestran que funciona.

Los nombres de integrante se reparten como prefieran: el guion usa Integrante 1 a 4.

---

## Antes de empezar (5 minutos antes)

1. XAMPP con MySQL encendido.
2. En `kodo-motors-expo-backend`:
   ```bash
   npm run dev
   ```
3. Postman abierto con la colección **`postman/kodo-comercial.postman_collection.json`**. En el entorno tienen que estar
   `adminEmail` y `adminPassword`.
4. Ejecuten una vez la carpeta **00 · Sesión y datos de partida**: inicia sesión y crea un cliente y un vehículo de prueba.
5. VS Code abierto en el backend, con la letra grande (Ctrl + +).

---

## Apertura · Integrante 1 (1 minuto)

**Qué decir:**
> El sistema de Kodo Motors tiene 8 servicios: contactos, vehículos, repuestos, órdenes, y los 4 que hoy mostramos:
> promociones, cotizaciones, pruebas de manejo y recordatorios.
> Los 4 nuevos se hicieron con el mismo molde de capas que vimos en la semana 5. Cada petición recorre este camino:

```
Postman → ruta → validador → controlador → servicio → repositorio → MySQL
                                      ↑ si algo falla → manejador de errores → 400 / 404 / 409
```

> Cada uno va a mostrar su servicio por ese camino y la regla de negocio que lo hace distinto de un CRUD.

---

## Integrante 1 · Promociones (3 minutos)

Este integrante explica las capas con calma. Como los demás usan el mismo molde, después pueden ir más rápido.

| Paso | Archivo y línea | Qué decir |
|---|---|---|
| 1. Puerta | `src/routes/promociones.routes.js:13` | "Llega un `POST /api/promociones`. Antes del controlador pasa por las reglas, `validar` y `soloCamposPermitidos`, que rechaza campos que no conocemos." |
| 2. Portero | `src/validators/promociones.validators.js:8-12` | "El código es obligatorio y se pasa a mayúsculas, así `mazda20` y `MAZDA20` son el mismo. Si no cumple el formato, responde 400 y ni siquiera llega al servicio." (Semana 9) |
| 3. Mesero | `src/controllers/promociones.controller.js:18` | "El controlador no piensa: le pasa los datos al servicio y responde **201 Created**." |
| 4. Cerebro | `src/services/promociones.service.js:36-43` | "**La regla:** la fecha de fin no puede ser anterior a la de inicio, y una promoción no puede nacer vencida." |
| 5. Base | `src/repositories/promociones.repository.js:39` | "Solo aquí hay SQL. Los valores van con `?`: MySQL los trata como datos, nunca como código. Eso evita la inyección SQL." (Semanas 6 y 7) |
| 6. Errores | `src/middlewares/manejarErrores.js` | "Si cualquier capa lanza un error, cae aquí y siempre responde con el mismo formato: estado, tipo, mensaje e idTraza." (Semana 10) |

**Demo en Postman:**
- **PR01 → 201.** "Mandé el código en minúsculas y se guardó en mayúsculas."
- **PR02 → 400.** "Fechas al revés: lo detiene el servicio."
- **PR03 → 409.** "Código repetido: es un **conflicto** con algo que ya existe, por eso 409 y no 400."
- **PR06 → 204 y PR07 → 404.** "DELETE no borra: desactiva. Las órdenes antiguas guardan qué promoción usaron."

---

## Integrante 2 · Cotizaciones (3 minutos)

| Paso | Archivo y línea | Qué decir |
|---|---|---|
| 1. Portero | `src/validators/cotizaciones.validators.js:8` | "Si alguien manda `precio_lista`, responde 400. **El cliente no pone el precio.**" |
| 2. Cerebro | `src/services/cotizaciones.service.js:53-56` | "**La regla:** el precio se lee del catálogo en el servidor. Si lo mandara el cliente, podría poner S/ 1." |
| 3. Otra regla | `src/services/cotizaciones.service.js:47-51` | "No se emiten dos cotizaciones vigentes del mismo auto para el mismo cliente: serían dos precios distintos para lo mismo." |
| 4. Modelo | `src/models/cotizacion.model.js:19` | "El precio final se calcula en **céntimos**, porque en JavaScript `0.1 + 0.2` no da `0.3`." |
| 5. Estados | `src/models/cotizacion.model.js:7` y `src/utils/estados.js` | "Una vigente pasa a aceptada o rechazada. Esas dos son finales: si se intenta otra cosa, 409." |

**Demo en Postman:**
- **CO01 → 400.** "Intenté poner el precio."
- **CO02 → 201.** "Aquí se ven el precio del catálogo y el precio final con el 5 % de descuento."
- **CO04 → 409.** "La CX-50 no tiene stock."
- **CO06 → 200 y CO07 → 409.** "Aceptada es final."

**El defecto que encontramos (cuéntenlo, suma puntos):**
> Las pruebas en memoria pasaban, pero contra MySQL real la cotización daba **500**. El log decía
> `Unknown column 'NaN'`. El repositorio del catálogo devuelve `precioUsd` y nosotros leíamos `precio_usd`.
> Lo corregimos y además hicimos que los datos de prueba imiten exactamente al repositorio real.
> Por eso probamos también contra la base real.

---

## Integrante 3 · Pruebas de manejo (3 minutos)

| Paso | Archivo y línea | Qué decir |
|---|---|---|
| 1. Portero | `src/validators/pruebas-manejo.validators.js:22` | "La licencia peruana es una letra y 8 dígitos, `Q12345678`. Se valida con una expresión regular." |
| 2. Cerebro: agenda | `src/services/pruebas-manejo.service.js:28-48` | "La prueba debe ser en el futuro, con máximo 30 días de anticipación, no en domingo si la sede no abre, y debe caber en el horario: dura una hora." |
| 3. Cerebro: la regla | `src/services/pruebas-manejo.service.js:50-58` | "**La regla:** el mismo auto no se presta dos veces a la misma hora en la misma sede, y un cliente no maneja dos autos a la vez." |
| 4. Base | `src/repositories/pruebas-manejo.repository.js:37-41` | "Esta consulta busca los choques. Solo cuentan las pruebas solicitadas o confirmadas: una cancelada libera el horario." |
| 5. Estados | `src/models/prueba-manejo.model.js:4` y `service.js:96-99` | "solicitada → confirmada → realizada, o cancelada. No se puede marcar como realizada una prueba que todavía no pasó." |

**Demo en Postman:**
- **PM01 → 201.**
- **PM02 → 409.** "El mismo auto a la misma hora."
- **PM03 → 400.** "17:30 no deja una hora completa antes del cierre a las 18:00."
- **PM06 → 409.** "No puedo decir que la prueba se hizo si es la próxima semana."

---

## Integrante 4 · Recordatorios y cierre (3 + 1 minutos)

| Paso | Archivo y línea | Qué decir |
|---|---|---|
| 1. Cerebro: canal | `src/services/recordatorios.service.js:29-41` | "**La regla:** solo se avisa por un canal que el cliente puede recibir. Si no aceptó WhatsApp o no tiene email, 409 y el mensaje dice qué canal usar." |
| 2. Cerebro: duplicado | `src/services/recordatorios.service.js:51-55` | "No se avisa dos veces lo mismo: un solo recordatorio pendiente por vehículo y servicio." |
| 3. Base | `src/repositories/recordatorios.repository.js:59-65` | "El cambio de estado lleva `AND estado = ?`. Si dos personas lo cambian a la vez, solo una gana." |
| 4. Estados | `src/models/recordatorio.model.js:6` | "pendiente → enviado → agendado. En cualquier punto se puede descartar." |

**Demo en Postman:**
- **RE01 → 409.** "WhatsApp a un cliente que no lo aceptó."
- **RE03 → 201.** "Por llamada sí se puede."
- **RE04 → 409.** "Un duplicado."
- **RE07 → 409.** "Agendado es final."

**Cierre: las pruebas** (Semana 11)
1. Abrir `tests/integracion/recordatorios.api.test.js:54` y leerlo en voz alta:
   > "Mando un recordatorio por WhatsApp para el auto de Carlos, espero 409 y que el mensaje diga que no acepta WhatsApp."
2. En la terminal, correr las pruebas y la colección. Las dos tienen que salir en verde.
   ```bash
   npm test
   ```
   ```bash
   npm run test:postman:comercial
   ```
3. **Romper a propósito** (si el profe pide más):
   > "Si borro la regla de choque de horario, falla 1 prueba. Si dejo que el precio sea 1, falla 1.
   > Si quito lo del WhatsApp, fallan 2. Las pruebas protegen cada regla."

---

## Preguntas probables

| Pregunta | Respuesta corta |
|---|---|
| ¿Por qué 409 y no 400? | 400 = el dato está mal escrito (fecha inválida). 409 = el dato está bien, pero choca con algo que ya existe (horario ocupado, código repetido). |
| ¿Por qué no hay DELETE en cotizaciones? | Es un documento comercial: se rechaza y queda el registro. Borrarlo sería perder historia. |
| ¿Dónde está el SQL? | Solo en los repositorios. Si mañana cambiamos de base, solo cambia esa capa. |
| ¿Cómo evitan la inyección SQL? | Con `?`. El valor nunca se pega al texto de la consulta. |
| ¿Qué es el token que manda Postman? | Es el login (JWT), un tema que se ve en la semana 13. La carpeta 00 inicia sesión sola. |
| ¿Las pruebas usan la base real? | Jest usa datos en memoria (rápido, sin XAMPP). Newman y Postman usan la base real. Hacemos las dos cosas. |
| ¿Qué pasa si dos asesores crean lo mismo a la vez? | La revisión está en el servicio. Los cambios de estado llevan `AND estado = ?`, así que solo uno gana. |

## Cifras para decir

- 4 servicios nuevos, 20 rutas.
- 146 pruebas nuevas en Jest: 102 de reglas y 44 de permisos. En total, 988 pruebas en verde.
- Postman: 32 peticiones y 64 aserciones en verde contra MySQL real. Se puede correr varias veces porque genera sus propios datos.
