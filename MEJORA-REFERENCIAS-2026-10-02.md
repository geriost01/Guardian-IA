# Guardian: referencias verificadas y conversacion real

Fecha local: 2 de octubre de 2026, America/Bogota. Los JSON conservan sus marcas UTC originales.

## Publicacion

- Aplicacion: https://rough-resonance-17b6.yilberel.workers.dev/
- Compilacion: `151c1c20601e`.
- Implementacion Cloudflare observada: `c0c56406`, produccion al 100%.
- Los 36 archivos publicos coinciden por SHA-256 con `dist`. `_headers` es configuracion, no un archivo publico adicional.
- Sigue existiendo un solo modelo: Qwen3 4B Instruct Q4. No se cambiaron sus pesos, URL ni SHA-256. La instalacion existente se conservo en Chrome.
- No se contrato computo, no se lanzo entrenamiento ni se activo un servicio de pago.

## Cambios reales

Se incorporaron ocho resumenes originales de fuentes primarias sobre sockets y BIOS de AMD, conduccion y conveccion, argumentos mutables y alias de Python, e igualdad estricta de JavaScript. Estan dentro de la biblioteca base guardada sin conexion; no requieren un modulo separado.

Esto es conocimiento de consulta, no entrenamiento del modelo ni respuestas predeterminadas vinculadas a preguntas. El modelo sigue generando el texto. La ampliacion no demuestra una mejora universal de inteligencia.

El buscador permite recuperar estas referencias aunque la pregunta incluya lenguaje coloquial. La excepcion exige procedencia identificada, dos palabras clave distintivas y coincidencia con el titulo. No amplia indiscriminadamente la busqueda de documentos adjuntos o mensajes antiguos. Se anadio una regresion que impide recuperar conduccion por una pregunta sobre lentes empanados solo por mencionar frio y caliente.

Archivos principales: `guardian-verified-references.json`, `src/core.js`, `scripts/build.mjs`, `tests/verified-references.test.mjs`. Se actualizaron tambien las comprobaciones de biblioteca offline del navegador y de produccion.

## Pruebas y alcance

- 98 pruebas unitarias aprobadas.
- Suite funcional de 39 pruebas en Chromium, Chromium movil y WebKit movil. El resultado final esta en `test-results/.last-run.json`.
- Produccion: hashes de 36 archivos, arranque, cabeceras de seguridad y anchura movil aprobados en Chromium y WebKit. Recarga sin conexion y calculos aprobados en Chromium.
- 12 respuestas nativas nuevas, repartidas entre tres conversaciones de cuatro turnos: componentes, fisica y programacion. Todas terminaron sin errores de ejecucion ni corte por limite. No todas fueron correctas.
- El ajuste final de relevancia se comparo contra esas doce entradas usando sus historiales generados originales: las doce entradas permanecieron identicas. Fue una comprobacion de entradas, no otras doce respuestas nuevas ni una nueva trayectoria conversacional.
- Auditoria de 100 entradas de conversaciones anteriores: 89 identicas y 11 distintas. Dos diferencias corresponden a una mejora de memoria publicada anteriormente; nueve corresponden a referencias. No equivale a 100 conversaciones nuevas ni a 89 respuestas correctas.
- Se evaluaron 25 turnos nativos del formato experimental que aislaba la ultima peticion. Se rechazo por regresiones de agenda y otros limites. El formato de produccion no fue sustituido por ese experimento.

Informes de datos: `.local/dialogue-verified-references-20261002.json`, `.local/dialogue-verified-references-final-replay-20261002.json`, `.local/reference-input-impact-final-20261002.json`, `.local/dialogue-isolated-heldout-20261002.json` y `.local/dialogue-isolated-transfer-20261002.json`.

## Tu Chrome: cuatro mensajes reales

Se creo un chat de prueba nuevo sin modificar los anteriores. Pantalla de 440 por 956; modelo instalado previamente; cuatro envios mediante los controles normales. El cuarto se genero con la red de esa pestana desconectada y `navigator.onLine === false`.

| Turno | Comprobacion | Resultado observado | Total | Primer texto |
| --- | --- | --- | --- | --- |
| 1 | Ryzen 5600 y B650 | AM4 frente a AM5, incompatibles | 160,7 s | 149,8 s |
| 2 | BIOS cambia socket? | No; mantuvo el contexto | 56,7 s | 45,5 s |
| 3 | Cambio a calor mano/metal | Mano pierde; metal recibe | 109,6 s | 101,7 s |
| 4 | Metal se enfria al recibir calor? | Corrigio: se calienta; sin conexion | 35,8 s | 24,3 s |

Son cuatro respuestas correctas para esos criterios concretos, no una certificacion de cualquier conversacion. Los tiempos estan guardados por la aplicacion, no estimados visualmente. CPU en los cuatro turnos: el adaptador de Chrome no ofrece `shader-f16`. Procesamiento de contexto aproximadamente 3,1-3,4 tokens/s y generacion aproximadamente 2,5-2,7 tokens/s. Primer turno sin cache de contexto; cambios de referencias reducen la reutilizacion del prefijo. No hay una comparacion controlada que permita afirmar una aceleracion por esta publicacion.

Datos exactos: `.local/chrome-references-20261002.json`. Chat: `5ab2f5bf-91d4-492e-a2e8-755ecb99a5fd`. Captura: `PRUEBA-REFERENCIAS-CHROME-2026-10-02.jpg`. Se restablecieron conexion y emulacion temporal; el chat queda abierto. Estas pruebas son del PC del usuario, no del iPhone fisico. WebKit automatizado tampoco sustituye una medicion en Safari de iOS.

## Limites que impiden llamarla definitiva

La evaluacion nativa todavia produjo una afirmacion falsa sobre incompatibilidad de B350/A520 con Ryzen 5600 y una explicacion termica contradictoria. Disponer de una referencia correcta no garantiza que el modelo la siga. El formato experimental tambien confundio una correccion de horario y genero detalles no aportados por el usuario.

El rendimiento CPU observado en Chrome sigue siendo insuficiente para una experiencia rapida. Esta entrega no resuelve el arranque en frio ni garantiza precision medica, conversaciones ilimitadas o conocimiento actualizado sin conexion. No se redujo el contexto ni se sustituyo el modelo por uno menor para ocultar las esperas.

Para el objetivo solicitado siguen pendientes una mejora generalizable del modelo, evaluacion independiente con conversaciones no usadas para corregirlo y verificacion de memoria, velocidad, descarga interrumpida y voz en el iPhone real. Anadir volumen de texto por si solo no acredita ese objetivo.

## Fuentes primarias

- [AMD Ryzen 5 5600: socket y chipsets](https://www.amd.com/en/support/downloads/drivers.html/processors/ryzen/ryzen-5000-series/amd-ryzen-5-5600.html).
- [AMD B650](https://www.amd.com/en/support/downloads/drivers.html/chipsets/am5/b650.html), [plataforma AM5](https://www.amd.com/en/products/processors/chipsets/am5.html) y [plataforma AM4 y requisitos de BIOS](https://www.amd.com/en/products/processors/chipsets/am4.html).
- [OpenStax: conduccion](https://openstax.org/books/college-physics-2e/pages/14-5-conduction) y [conveccion](https://openstax.org/books/college-physics-2e/pages/14-6-convection).
- [Python: argumentos predeterminados](https://docs.python.org/3/tutorial/controlflow.html#default-argument-values) y [nombres y objetos](https://docs.python.org/3/tutorial/classes.html#a-word-about-names-and-objects).
- [MDN: igualdad estricta](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Strict_equality).
