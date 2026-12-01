# Descarga y activación de Guardián — 21 de noviembre de 2026

## Cambios publicados

- La descarga muestra la velocidad reciente y un ETA aproximado calculado sobre una ventana móvil de 12 segundos.
- El modelo Qwen solicita dos rangos de 4 MiB en paralelo. Cada respuesta debe ser HTTP `206` con `Content-Range` exacto. Los bloques se guardan en orden tan pronto como termina cada tramo; si el segundo tramo se pausa o falla, el primero queda confirmado.
- El avance de descarga se mide desde el inicio fijo del lote para que no retroceda ni cuente bytes dos veces mientras se confirman bloques.
- La pausa, reanudación y recarga conservan los bloques verificados. SHA-256 y la activación siguen siendo obligatorias antes de mostrar el modelo como activo.
- Al abandonar la página se libera el runtime de inferencia, conservando la identificación del modelo para que pueda volver a cargarse. El cambio busca reducir presión de memoria al navegar o recargar.
- Se ajustó el estilo para responder una vez y se agregó una corrección puntual de repetición consecutiva de «porque» sin alterar frases comunes como «porque sí».

## Pruebas de código y del servicio real

- `npm.cmd test`: 243 aprobadas, 0 fallidas.
- WebKit móvil: 33/33 pruebas de descarga y almacenamiento aprobadas; en el conjunto ampliado de descarga, almacenamiento, app y streaming, 40/40. Cubren pausa del rango vecino, conservación del bloque ya completo, reanudación desde el byte exacto, progreso monotónico, recarga, pérdida de red, almacenamiento e integridad. Tras añadir la limpieza determinista de una repetición «porque», las pruebas de app y streaming pasaron 7/7.
- En una prueba directa contra el alias oficial, el CDN real devolvió `206` con rangos exactos. El primer bloque de 4 MiB quedó guardado mientras el siguiente se detenía; después de reanudar se llegó a 12 MiB guardados. El contexto de prueba se cerró y descartó el fragmento incompleto.
- Recorrido completo más reciente en WebKit móvil emulado, build `97dc0e9424d1`: se descargaron los 2.497.280.736 bytes, con dos pausas y una recarga; SHA-256 correcto y activación CPU automática al terminar, a los 1.176 s. La prueba offline en español coloquial respondió en 61,8 s y la continuación en inglés en 34,2 s. El texto español repitió «porque»; por eso se añadió una limpieza determinista para esa forma y pasó su prueba unitaria. Esa corrección de texto aún no se ha repetido con la descarga completa del modelo.
- En muestras de `fetch` de 32 MiB en Node, un rango midió 1,30–1,41 MiB/s; dos rangos simultáneos 2,11 MiB/s; cuatro, 2,04–2,16 MiB/s. Se usan dos porque rindieron casi igual que cuatro con menos memoria. El resultado no garantiza la misma mejora en todos los dispositivos o redes.
- La comprobación de producción de `b96ec8fa8649` confirmó 38 archivos idénticos al build local. Chromium y WebKit comprobaron diseño, cabeceras de seguridad, inicio y 16/16 archivos del shell offline; Chromium también pasó la recarga y los cálculos sin red.

## Límites pendientes

- Después de la respuesta offline, una recarga en frío del contexto WebKit de Windows siguió devolviendo `WebKit encountered an internal error`, sin error JavaScript de Guardián. Se libera el runtime al salir de la página, pero ese cambio no eliminó el fallo de recarga en la emulación. La emulación no determina si Safari en el iPhone falla.
- No se controló físicamente un iPhone. La primera descarga, el espacio disponible, la suspensión de Safari y la recarga fría deben confirmarse en el iPhone 17 Pro Max con su iOS real.
- La limpieza de la repetición «porque» está cubierta por una prueba unitaria, pero todavía no se volvió a ejecutar el modelo completo con esa corrección. La velocidad de inferencia en el iPhone no está medida.

## Ronda de usuario y traducción natural — 21 de noviembre de 2026

- En Chrome de Windows, con Qwen3 4B instalado, se probaron tres turnos coloquiales con errores («toy», «q», «pa», «pana») y cambios de estilo. Guardián mantuvo que la respuesta debía ir en inglés y respondió en 6,0 s, 4,9 s y 7,1 s con el modelo ya caliente.
- La primera traducción «Tell me when you arrive» era correcta pero literal. Se añadió una indicación condicional para preferir lenguaje cotidiano en solicitudes de traducción, respetando cuando el usuario pide traducción literal. La nueva prueba en la versión publicada respondió «Tell me when you get there» y mantuvo el hilo con «Let me know when you get there»; tardó 40,5 s en la primera respuesta tras actualizar/activar el modelo y 6,9 s en el seguimiento.
- Tras aplicar la actualización en Chrome, el modelo local ya descargado pasó de “Activando motor CPU” a “Activo” en unos segundos, sin volver a descargar los 2,50 GB. Esto se observó en escritorio; no certifica la activación en Safari del iPhone.
- Validación del build `40544c07b759`: 246/246 pruebas unitarias, 12/12 pruebas Playwright de streaming en Chromium/WebKit y 38/38 archivos publicados coinciden por SHA-256. La comprobación de producción también validó inicio, cabeceras y 16 archivos del shell offline en Chromium y WebKit; Chromium pasó cálculos sin red.
- La prueba real de traducción fue en Chrome de escritorio con conexión disponible. La aplicación identifica las respuestas como locales, pero esa conversación concreta no se usó como prueba de inferencia con la red desconectada. La comprobación automatizada sin red cubre shell, referencias y cálculos; no equivale a certificar el chat del iPhone.

## Regresión de salas compartidas — 21 de noviembre de 2026

- Se reprodujo y corrigió una carrera: una respuesta de sincronización o envío que llegaba después de cambiar de sala podía contaminar la sala nueva. La sincronización ahora conserva el identificador de sala de la solicitud y descarta respuestas tardías después de operaciones asíncronas.
- La suite completa de navegador pasó 177/177 en Chromium de escritorio, Chromium móvil y WebKit móvil emulado. Incluyó el caso de cambio de sala durante una solicitud pendiente, reintento tras perder la respuesta del envío, cola local sin conexión simulada y protección frente a HTML en mensajes.
- `npm.cmd test`: 246/246. `messaging/worker/smoke-test.mjs` pasó contra un Worker local con D1 local separado de producción: salas por enlace secreto, acceso desde dos dispositivos, cursores, reintentos, origen/CORS y validaciones.
- Prueba de carga local de la sala invitada: 1.000 mensajes de dos dispositivos en 50 lotes, recuperación completa en 10 páginas de 100, orden y contenido intactos, sin duplicados; repetir el primer lote devolvió los mismos IDs y secuencias. Se usó D1 local, sin insertar mensajes de prueba en el servicio público.
- Build publicado: `3ee8a2bda9cf`, preview `https://7c7726f9.guardian-534.pages.dev`; alias oficial `https://guardian-534.pages.dev`. La comprobación posterior encontró 38/38 archivos idénticos al build. Chromium y WebKit verificaron inicio, diseño móvil, cabeceras de seguridad y los 16 recursos del shell offline; Chromium también pasó recarga sin red y cálculos.
- Las comprobaciones de WebKit son emulación en Windows, no una certificación en un iPhone físico. La ruta real del chat necesita conexión para sincronizar con otra persona; la cola local conserva mensajes sin red y los envía al reconectar.

## Publicación actual

- Build: `3ee8a2bda9cf`.
- Deployment: `https://7c7726f9.guardian-534.pages.dev`.
- Alias oficial: `https://guardian-534.pages.dev`.
- Cloudflare Pages: `guardian`.

El Worker autoriza CORS desde el dominio oficial, no desde deployments de prueba con hostname temporal. Las pruebas reales se dirigieron al alias oficial y no se amplió la lista de orígenes.
