# Latencia de CPU: comparacion y publicacion

Version publicada: `dc578ba86326`. Despliegue Cloudflare: `b8c0ed64`.

## Cambio

`runtimeThreads` mantiene un hilo sin aislamiento, hasta cuatro en equipos
con menos de doce procesadores logicos y usa seis a partir de doce.
La seleccion no requiere configuracion del usuario ni descargar otro modelo.
Se conserva Qwen3-4B-Instruct-2507 Q4_K_M, contexto 8192, cache q8, lotes
128/64, instrucciones, historial, muestreo y limites de salida. No se
incorporaron respuestas preparadas ni un segundo modelo.

## Comparacion en el Chrome del usuario

Equipo: Ryzen 5 5500, seis nucleos y doce procesadores logicos. CPU/WASM,
runtime b10663-83d855c. Panel local con el mismo GGUF, instrucciones actuales,
formato de conversacion de produccion, temperatura 0.2 y seed 42.
Cada primera pregunta se hizo tras recargar el motor, con cache_n = 0.

Pregunta: por que un ventilador refresca aunque no enfrie el aire, en dos frases.

| Hilos | Lote/micro-lote | Primer texto | Total | Entrada tokens/s | Salida tokens/s |
| --- | --- | ---: | ---: | ---: | ---: |
| 4 | 128/64 | 61.366 s | 75.796 s | 4.281 | 3.469 |
| 4 | 512/256 | 61.901 s | 76.538 s | 4.240 | 3.428 |
| 6 | 512/256 | 42.058 s | 52.544 s | 6.250 | 4.765 |
| 6 | 128/64 | 42.811 s | 53.486 s | 6.134 | 4.698 |
| 4 (repeticion) | 128/64 | 63.049 s | 80.782 s | 4.163 | 3.444 |

Las primeras cuatro respuestas fueron textualmente iguales y explicaron
la circulacion del aire y la evaporacion del sudor. La repeticion con cuatro
hilos cambio la redaccion y genero mas tokens; no se asume determinismo
absoluto ni que toda diferencia de tiempo total sea atribuible a los hilos.
El procesamiento de los mismos 260 tokens si fue consistentemente mas rapido
con seis hilos en estas mediciones. Aumentar el lote por si solo no ayudo y
se descarto para evitar aumentar memoria sin beneficio observado.

Se hicieron ademas dos continuaciones sobre una habitacion vacia y cerrada:
seis hilos, 32.060 s primer texto / 45.694 s total; cuatro hilos, 48.310 s /
65.129 s. Ambas negaron que el ventilador enfriara la habitacion. Los
historiales no son identicos porque la repeticion anterior cambio el texto;
estos segundos turnos no son una comparacion aislada exacta. Las explicaciones
omiten el calor del motor y la de cuatro hilos tiene redaccion causal confusa.

Son siete respuestas comparativas, no siete conversaciones independientes
ni una certificacion general de calidad. Registro completo:
`.local/chrome-threads-20260929.json`.

## Produccion

En la aplicacion publica, vista movil de Chrome, la misma pregunta produjo:
"Un ventilador no enfria el aire, pero hace que el aire circule mas rapido
sobre la piel. Esto aumenta la evaporacion del sudor, que es un proceso que
requiere energia termica, y por eso se siente mas fresco."

- Primer texto: 42.860 s. Total: 54.065 s.
- Entrada: 260 tokens, cache_n = 0, 6.132 tokens/s.
- Salida: 56 tokens segun el runtime, 4.729 tokens/s.
- Registro: `.local/chrome-threads-production-20260930.json`.
- Captura: `PRUEBA-LATENCIA-2026-09-30.png`.

La respuesta completa y su tiempo sobrevivieron al cierre/reapertura de Chrome.
La captura posterior muestra la respuesta guardada y el motor nuevamente listo;
el tiempo de la respuesta no representa la duracion de esa recarga.

## Verificacion y limites

86 pruebas unitarias y 39 de navegador pasaron, incluidas pruebas de conteo
de hilos, contexto/precision conservados, cancelacion, almacenamiento y
Chromium/WebKit movil. Produccion: 36 archivos con SHA-256 coincidente;
arranque, cabeceras y layout movil; recarga offline y calculo en Chromium.

La mejora aproximada de 30% corresponde a este PC y a las muestras descritas.
No demuestra esa mejora en el iPhone ni en todos los temas. La configuracion
de dispositivos con menos de doce procesadores logicos no cambia. No se
han resuelto los fallos cognitivos documentados en los informes anteriores.
No se rebajo el modelo para acelerar; tampoco se afirma ausencia universal
de regresiones semanticas a partir de esta muestra limitada.
