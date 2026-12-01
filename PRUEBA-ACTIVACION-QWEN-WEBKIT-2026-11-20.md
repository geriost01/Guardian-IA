# Prueba de activación offline de Guardián

Fecha: 20 de noviembre de 2026  
Publicación: Cloudflare Pages `d5719584`  
Build: `22a0221f8c9d`

## Resultado

- Se abrió la publicación en una sesión temporal de Playwright WebKit con emulación móvil.
- Se descargó el modelo Qwen3 4B completo (2,50 GB) y la verificación de integridad terminó.
- El motor CPU quedó activo; el botón del modelo mostró `Activo`.
- Se deshabilitó la red del navegador y `navigator.onLine` quedó en `false`.
- El modelo respondió en modo `Guardián` a una pregunta nueva de fotosíntesis en 91,4 segundos.
- No hubo errores de página durante la conversación.
- Al cerrar la sesión temporal se eliminó el perfil de prueba; no se modificaron chats ni el perfil personal de Chrome.

## Alcance

Esta prueba valida la descarga, verificación, almacenamiento, activación CPU y una respuesta offline del modelo real en WebKit móvil emulado. No equivale a ejecutar Safari en el iPhone físico: el dispositivo, la memoria disponible y el sistema operativo no fueron los del iPhone 17 Pro Max.

La prueba de recuperación tras un fallo de activación usa un modelo pequeño de verificación para comprobar que el reintento no vuelve a descargar el archivo. La prueba de este informe valida el modelo Qwen real y su respuesta offline, pero su primer intento de activación terminó correctamente.

## Actualización: verificación y reapertura offline

Publicación actual: Cloudflare Pages `a0d3e703`, build `55ba40d7e608`. `release.json` y el SHA-256 de `assets/main.js` en `https://guardian-534.pages.dev` coinciden con el build local.

- `npm test`: 226 aprobadas.
- `npm run test:browser`: 132 aprobadas, 3 omitidas. Las omisiones son las variantes redundantes de dos cuentas en dispositivos móviles y el stress de 50.000 mensajes en WebKit de Windows.
- El test real de dos cuentas pasó: alta, cola offline, recarga, entrega al reconectar y recibo de lectura.
- Un stream de 24 MiB, con fragmentos irregulares que cruzan bloques de 4 MiB, pasó la descarga y el SHA en WebKit móvil.
- Una lectura local corrupta simulada se releyó sin redescarga; una discrepancia persistente sigue siendo rechazada.
- El test del modelo real descargó 2,50 GB, verificó el hash y activó CPU. En otra descarga completa, el hash falló; se añadió un único reintento de lectura local antes de volver a rechazar el archivo.
- El shell offline y el cálculo local `2 + 3 * 4 = 14` pasaron en Chromium contra producción.
- WebKit en Windows devuelve `WebKit encountered an internal error` al recargar o abrir una pestaña nueva offline en la publicación, incluso sin el modelo. En esa misma sesión, el Service Worker controla la página y la caché contiene `index.html`; no hubo errores JavaScript. Las pruebas offline de WebKit contra el servidor de fixtures local pasan. Esto no permite confirmar si el problema afecta Safari físico.

La activación Qwen y una respuesta offline en el mismo tab sí se validaron; la reapertura offline tras cerrar ese tab queda pendiente de comprobar en el iPhone real.

## Validación final del build publicado

En `55ba40d7e608`, una sesión temporal WebKit emulando iPhone 17 Pro Max descargó nuevamente los 2,50 GB, pasó SHA‑256, activó CPU y respondió con la red del navegador desactivada en 53,5 s: «Porque el hielo es menos denso que el agua líquida, lo que le permite flotar». No hubo errores JavaScript. El entorno WebKit informó dos fallos internos al cargar el icono `icon-192.png`, sin afectar la conversación. Esta descarga pasó al primer intento, así que el reintento de hash sigue validado con una discrepancia simulada, no con una discrepancia real del modelo.

## Reparación de archivo OPFS ausente

Build publicado: `8b3c8b15933a` (`https://5a44fabd.guardian-534.pages.dev`, alias principal `https://guardian-534.pages.dev`). Encontré un estado obsoleto posible: Safari podía conservar en IndexedDB la marca de “completo” aunque el archivo grande de OPFS ya no existiera. Eso hacía que Descargas mostrara `Activar` y escondiera que faltaba el archivo.

- Guardián ahora compara el tamaño real del archivo OPFS cuando el manifiesto indica que los bloques de IndexedDB ya se habían liberado.
- Si ese archivo falta o no coincide en tamaño, el modelo deja de aparecer como instalado; al reintentar con conexión, se borra solo el manifiesto obsoleto y se prepara una descarga reparable.
- `npm test`: 227 aprobadas.
- `npm run test:browser`: 135 aprobadas, 3 omitidas por límites conocidos del emulador. La reparación pasó en Chromium, Chromium móvil y WebKit móvil; la suite incluyó pausa, reanudación, flujo offline y chat entre dos cuentas.
- La mensajería de dos cuentas se ejecutó contra un Worker y D1 locales; las cuentas de prueba se eliminaron al terminar.
- Producción sirve el mismo `release.json` y el mismo SHA-256 de `assets/main.js` que el build local.

Esta validación del caso OPFS desalojado usó un archivo pequeño de prueba; no repetí la descarga real de 2,50 GB para esta reparación. La última activación con el modelo completo sigue siendo la prueba WebKit móvil emulada anterior. El arranque después de cerrar Safari en el iPhone físico aún requiere validación en ese dispositivo.

## Publicación final y tolerancia a errores temporales

Build final publicado: `a5ab0bba5f63` (`https://85dfe67a.guardian-534.pages.dev`). Se verificó que `https://guardian-534.pages.dev` entrega el mismo `release.json` y el mismo SHA-256 de `assets/main.js` que el build local.

- Una excepción temporal al consultar OPFS ahora conserva el estado de instalado; solo `NotFoundError`, ausencia confirmada o tamaño incorrecto marcan el modelo para reparación. Así no se borra una instalación válida por un error momentáneo del navegador.
- Después de ese último ajuste: `npm test` quedó en 227 aprobadas y el caso de OPFS desalojado pasó en los tres perfiles de Playwright.
- Chrome móvil emulado abrió la publicación, quedó controlado por el Service Worker, perdió la conexión y recargó el chat desde caché sin errores JavaScript.

La suite de navegador completa había pasado justo antes del último ajuste: 135 aprobadas y 3 omitidas. Aún no es una prueba en un iPhone físico; Safari necesita confirmación allí para el reinicio frío offline.

## Descarga y chat offline del build actual

Build `385be758e841`, publicado en `https://6f1e7c24.guardian-534.pages.dev`; el alias `https://guardian-534.pages.dev` entrega el mismo `release.json` y el mismo SHA-256 de `assets/main.js`.

- WebKit con viewport móvil y agente de usuario iPhone descargó el modelo real de 2,50 GB en unos 454 s. Guardián pasó a “Verificando integridad”, activó el modelo en CPU y mostró `Activo` a los 501 s desde el inicio.
- Con la red del navegador deshabilitada, una pregunta nueva obtuvo una respuesta coherente sobre por qué flota el hielo en 54,8 s. `navigator.onLine` era `false` y no hubo errores JavaScript.
- Al recargar el sitio de producción sin conexión, Playwright WebKit en Windows devolvió `WebKit encountered an internal error`, igual que en la prueba anterior; el shell sí figuraba cacheado y controlado por Service Worker antes de quitar la red. No puedo atribuir ese fallo al Safari del teléfono ni certificar que allí ocurra.
- El diagnóstico de almacenamiento ahora registra conectividad, control del Service Worker, versión del shell y presencia de `index.html` en la caché, sin exportar mensajes.
- Después de este cambio: las 227 pruebas unitarias pasan y la prueba del diagnóstico pasa en Chromium, Chromium móvil y WebKit móvil. La suite completa (135 aprobadas, 3 omitidas) corresponde al build anterior a este cambio de diagnóstico.

**Validación física pendiente:** no hay un iPhone/Safari conectado a esta sesión de Windows. La prueba WebKit anterior sirve para detectar errores de la app, pero no sustituye la prueba en el iPhone 17 Pro Max.

## Mejora publicada: voz local opcional

Build `bad2e1ad9c37`, publicado en `https://9d21c641.guardian-534.pages.dev`; el alias `https://guardian-534.pages.dev` entrega el mismo `release.json` y el mismo SHA-256 de `assets/main.js` que el build local.

- Activar el modelo de chat ya no inicia por su cuenta la descarga opcional de Whisper (unos 42 MB). La voz local queda disponible al pulsar su botón; así, el usuario que solo necesita chat no recibe otra descarga ni trabajo de red inesperado.
- La prueba de activación aislada pasó en Chromium escritorio, Chromium móvil y WebKit móvil; también confirmó que Whisper no hizo peticiones, su botón quedó habilitado y el contador solo incluyó el modelo de chat.
- Las 12 pruebas de `tests/browser/download-ui.spec.js` pasaron en los tres perfiles. `npm test`: 227 aprobadas. `npm run build`: correcto.
- El archivo `assets/main.js` publicado tiene el mismo tamaño (975.763 bytes) y SHA-256 (`0FE05A02BE6596D6838EC0C179B378FC07393018DCBF1FB05621C25FAD89FD80`) que el local; el build publicado confirma `bad2e1ad9c37`.

Esta mejora no cambia el peso del modelo principal ni su calidad. La activación, respuesta offline y reanudación en navegador emulado ya se documentaron arriba. La recarga fría y el chat offline todavía deben confirmarse en Safari del iPhone 17 Pro Max real.

## Diagnóstico offline y publicación

Build `775965334815`, publicado en `https://15f9e65f.guardian-534.pages.dev`; el alias `https://guardian-534.pages.dev` y la URL de publicación sirven el mismo `release.json` y el mismo SHA-256 de `assets/main.js` que el build local.

- Corregí el diagnóstico de almacenamiento: antes solicitaba `release.json` por red, que no forma parte del shell offline. Al estar sin conexión, podía dejar `shellVersion` vacío y `shellCached` en `false` aun cuando la aplicación estuviera guardada.
- Ahora pregunta al Service Worker activo por la versión y su lista de archivos principales, y verifica los 16 archivos del shell local. El informe incluye cuántos encontró; no necesita internet ni exporta conversaciones.
- Chromium, Chromium móvil y WebKit móvil pasaron la exportación del diagnóstico con la conexión desactivada; los tres identificaron la versión local y confirmaron los archivos del shell.
- Validación completa: `npm test`, 227 aprobadas; `npm run test:browser`, 138 aprobadas y 3 omitidas por limitaciones conocidas del emulador WebKit móvil. La prueba activa de dos cuentas pasó contra Worker y D1 locales: cola offline, recarga, entrega, duplicados y recibo de lectura. Se limpiaron las dos cuentas de prueba.
- En producción, el build es `775965334815`; SHA-256 local y publicado de `assets/main.js`: `7868589B11098F70DC7C7774A33CEB3390E9D667AFCCEE0F7F25702C974764A3`.

Esto mejora la capacidad de diagnosticar una prueba offline real, pero la certificación final sigue pendiente en Safari del iPhone 17 Pro Max. El emulador Windows WebKit no reemplaza al dispositivo físico ni permite certificar el reinicio frío allí.

## Recorrido completo del modelo real en la publicación actual

Publicación probada: `775965334815` (`https://guardian-534.pages.dev`), WebKit móvil emulado con agente de usuario de iPhone 17 Pro Max y perfil de navegador de prueba.

- Desde un perfil limpio se descargaron los 2,50 GB; la descarga terminó en unos 420 s, SHA‑256 llegó al 100 % y el modelo quedó activo en CPU a los 475 s desde el inicio.
- Con la red del contexto desconectada, Guardián contestó el mensaje coloquial `ola por q el yelo flota? explicamelo corto` con una explicación correcta de densidad, y contestó en inglés el seguimiento `and when it melts, where does the water go?`, manteniendo el tema. No hubo errores JavaScript.
- El diagnóstico también se descargó sin red: indicó el modelo instalado, motor listo y los 16/16 archivos del shell guardados.
- El intento posterior de recarga en frío con la emulación offline de WebKit Windows volvió a devolver `WebKit encountered an internal error`. Esto coincide con la limitación conocida de la emulación; no demuestra un fallo de Safari en iPhone. En esta sesión la conversación offline previa a la recarga sí funcionó.
- La prueba integral se puede repetir con `node scripts/smoke-real-model-webkit.mjs`; el perfil de datos es temporal y se elimina al cerrar la sesión. La prueba de producción `node scripts/check-production.mjs` también confirmó 38 archivos con SHA‑256 idéntico, y navegación/cálculo/diagnóstico offline en Chromium y WebKit.

**Estado de certificación:** descarga, integridad, activación CPU, chat offline en español coloquial e inglés, y diagnóstico offline quedaron comprobados en WebKit emulado. La recarga fría y la prueba con el iPhone físico siguen sin certificar; el iPhone no está conectado a esta sesión.

## Corrección ortográfica de «yelo» y publicación — 2026-11-20

Durante la conversación offline anterior, Guardián entendió la pregunta `ola por q el yelo flota? explicamelo corto`, pero repitió la palabra mal escrita. Se corrigió el único caso seguro para esta palabra: `yelo` en minúscula tras un artículo o preposición española ahora llega al modelo como `hielo`. El texto original que ve el usuario y el historial guardado permanecen intactos; nombres con mayúscula y entradas en inglés no se cambian.

Prueba con el Qwen3 4B Q4 local, seed 42 y el mismo formato de conversación:

| Entrada al modelo | Respuesta generada |
|---|---|
| Sin normalizar: `Por q el yelo flota? Explícamelo corto.` | «El yelo flota porque es más ligero que el agua. Por eso se queda en la superficie.» |
| Normalizada: `Por q el hielo flota? Explícamelo corto.` | «Porque el hielo es menos denso que el agua. Cuando el agua se congela, sus moléculas se separan y ocupan más espacio, haciendo que el hielo flote.» |

La prueba confirma que el modelo ahora responde con la ortografía correcta y explica la causa. Fue una sola comparación; la segunda generación aprovechó el modelo y prompt ya calientes, por lo que estos tiempos no certifican una reducción de latencia.

- `npm test`: 228 aprobadas.
- Playwright: 21 aprobadas en Chromium, Chromium móvil y WebKit móvil.
- Pages publicó `fc593b21f928` en `https://ba1fe6fe.guardian-534.pages.dev`; el Worker también quedó sincronizado, versión `e8b8ffdd-df65-4153-aefe-2480d02fd55d`.
- `node scripts/check-production.mjs` pasó en Pages y Worker: 38 archivos con SHA-256 igual al build; Chromium cargó la app y calculó offline; Chromium y WebKit verificaron los 16 recursos del shell desde caché. `/v1/health` respondió `ok`. No se crearon usuarios ni mensajes y no se modificó D1.
- Recorrido visible en el Chrome del equipo: abrí la página publicada, apliqué el aviso de versión nueva y confirmé que quedó lista sin aviso pendiente. Ese perfil muestra `0` descargas y el botón `Descargar`, así que no tiene el modelo instalado; no inicié su descarga de 2,50 GB.

Esta mejora se probó con Qwen local en CPU, pero la certificación de descarga, activación y chat offline debe repetirse en Safari del iPhone físico. La emulación WebKit en Windows no certifica el iPhone ni el reinicio frío de Safari.

## Limpieza y descarga completa del release actual — 2026-11-20

Repetí la prueba desde un contexto WebKit temporal, vacío y desechable. No borré la caché, los chats ni el modelo de tu perfil habitual de Chrome; ese perfil mostraba 0 descargas. El contexto temporal se cierra al finalizar, por lo que también elimina su caché de prueba.

Release: `1583bce1d96a` (`https://92b76d18.guardian-534.pages.dev`), sincronizado con Worker versión `9716b8e6-070f-4049-83b4-b99fde23fe13`.

- Descarga de 2,50 GB finalizada aproximadamente a los 424 s; verificación de integridad completada y activación automática en CPU a los 489 s desde el inicio. No hubo que pulsar otra vez «Activar».
- Con `navigator.onLine === false`, la pregunta `ola por q el yelo flota? explicamelo corto` recibió en 57,4 s una respuesta en español, con ortografía corregida y explicación de densidad.
- El seguimiento `and when it melts, where does the water go?` recibió en 30,9 s una respuesta en inglés. Este caso había fallado en la primera ejecución, que contestó en español; añadí una nota de idioma solo al detectar un cambio claro entre turnos. La prueba Qwen local y el recorrido offline publicado ya confirmaron el cambio.
- El diagnóstico offline informó modelo instalado, motor `ready` y 16/16 archivos del shell. `pageErrors` quedó vacío.
- La recarga fría offline volvió a devolver `WebKit encountered an internal error`. Las pruebas WebKit sobre inicio, almacenamiento, descarga/reanudación y diagnóstico pasan; ese error de navegación no certifica un fallo de Safari en iPhone y tampoco permite dar por aprobada la recarga fría allí.
- La suite completa pasó: 229 unitarias; Playwright, 138 aprobadas y 3 omitidas por límites conocidos del perfil móvil emulado. La prueba real del chat entre dos amigos pasó con Worker/D1 local: espera offline, recarga, entrega única y recibo de lectura. La D1 local quedó con 0 usuarios, conversaciones, mensajes y eventos.
- Pages y Worker pasaron `node scripts/check-production.mjs`: 38 archivos con SHA-256 idéntico al build; navegación, cálculo y diagnóstico offline correctos, y `/v1/health` respondió `ok`. No se crearon cuentas ni mensajes en producción ni se modificó D1.

**Límite:** WebKit en Windows no equivale a Safari de iPhone 17 Pro Max. El reinicio frío offline en el iPhone físico continúa pendiente.
