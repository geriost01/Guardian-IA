# Calculo local e identidad: 2026-10-03

## Cambio funcional conservado

Las ordenes explicitas de matematicas en ingles ahora usan los motores existentes mathjs/nerdamer, igual que las equivalentes en espanol: solve, differentiate, simplify, factor/factorize/factorise, calculate/evaluate y convert ... to/into. Las explicaciones del resultado respetan el idioma de la orden.

No se agregaron respuestas a preguntas memorizadas ni se entreno el modelo. Los valores se calculan a partir de la expresion; se conservan los limites de operaciones, tamanos, variables y funciones. Las ordenes no matematicas que el motor no entiende siguen devolviendo null para que la aplicacion mantenga su recorrido de conversacion.

Archivos: `src/math-request.js`, `src/math-core.js`, `tests/math-language.test.mjs`, `tests/browser/app.spec.js`.

## Prueba En El Chrome Del Usuario

Candidata local `eb76bac14dab`, http://localhost:4187/, pantalla movil440x956, red emulada sin conexion y recarga desde el service worker. No habia modelo instalado en ese origen local. No se modifico la instalacion del origen publico.

| Entrada | Resultado comprobado | Tiempo observado |
| --- | --- | ---: |
| Solve the equation: 3*x+2=20 | x = 6 | 1076 ms |
| Convert 108 km/h to m/s | 30 m/s | 332 ms |

Son duraciones de automatizacion, incluyendo escribir, pulsar y esperar el resultado visible. No son tiempos internos del motor, mediciones de iPhone ni una comparacion emparejada de velocidad del modelo. Confirman que estas operaciones no necesitan cargar el modelo de2.50GB ni esperar inferencia. La red y el viewport temporales se restauraron.

Datos: `.local/math-chrome-20261003.json`. Captura: `PRUEBA-CALCULO-OFFLINE-2026-10-03.jpg`.

## Experimento De Conversacion Descartado

Se ejecutaron12 mensajes en cuatro conversaciones nuevas, dos veces: control y una instruccion general adicional de identidad. Total24 respuestas reales, sin errores tecnicos. Cada variante sostuvo su propio historial generado; no se insertaron respuestas ideales.

La instruccion adicional mantuvo los dos fallos criticos: tras redactar en nombre del usuario, el modelo afirmo ser quien repara radios y ser la panadera Nora. Las tres operaciones del plan secuencial fueron correctas en ambas variantes. La respuesta final de inventario mejoro su uso de pronombres, pero eso no justifica adoptar una instruccion que sigue fallando el objetivo principal.

Medianas nativas de esta muestra: control3037.5ms; experimento2890ms. No se considera una mejora de velocidad demostrada: muestra pequena, respuestas diferentes y errores de coherencia persistentes. La instruccion experimental no se incorporo al producto.

Casos: `scripts/dialogue-speaker-transfer-20261003.json`. Informes: `.local/speaker-transfer-control-20261003.json` y `.local/speaker-transfer-anchor-20261003.json`.

## Verificacion Y Alcance

118 pruebas unitarias y39 funcionales aprobadas. Se ampliaron las pruebas funcionales sin conexion para cubrir una ecuacion y una conversion en ingles en Chromium escritorio, Chromium movil y WebKit movil. Una primera repeticion tuvo38 aprobadas y un fallo de sincronizacion en la prueba de streaming WebKit: el boton Detener aparece antes de que termine el guardado y empiece el motor simulado. Se corrigio la prueba para esperar el callback real del fixture, sin introducir demoras en la aplicacion; la siguiente suite completa aprobo39/39. Esto no certifica conversacion general ni Safari en hardware iPhone.

Al finalizar esta ronda la candidata seguia local. Posteriormente se publico por solicitud del usuario: ver `PUBLICACION-2026-10-03.md`. Conserva los ajustes anteriores de memoria y referencias, que tampoco deben anunciarse como una mejora general de inteligencia demostrada. El cambio de esta ronda mejora un conjunto concreto de funciones matematicas, no resuelve los fallos generales de identidad, interpretacion o memoria.
