# Chrome: progreso y rendimiento, 2026-09-26

## Cambio publicado

Release `5dc8c4fd4a54`, Cloudflare `a800a3e0`.

El watchdog reconoce progreso creciente del procesamiento del prompt antes del primer texto. No reinicia por recibir solo eventos vacios, repetidos, invalidos o regresivos. La peticion habilita `return_progress` y conserva las metricas `timings` y `backend` en el mensaje local. No se envian a un servicio de telemetria.

Modelo, cuantizacion, contexto, instrucciones y parametros de muestreo sin cambios. No se agregaron respuestas preparadas.

## Verificacion

- 74 pruebas unitarias aprobadas, incluidas dos nuevas pruebas de progreso y bloqueo.
- 21 pruebas de navegador aprobadas (Chromium, Chromium movil y WebKit movil).
- Produccion: 36 archivos con SHA-256 coincidente; arranque, cabeceras y layout movil; recarga offline y calculo en Chromium.
- Chrome real del usuario, viewport solicitado de 440 x 956. Cache activa `guardian-shell-v2-5dc8c4fd4a54` y codigo con progreso habilitado comprobados antes de conversar.
- Actualizacion del service worker solicitada desde diagnostico y aplicada con el boton Actualizar. Modelo descargado conservado. No se modificaron permisos del navegador.

## Conversacion comparable

Conversacion nueva. Mismos dos primeros mensajes del informe PRUEBA-AUTORIA-2026-09-26.md.

1. Estela repara lamparas, Julian estudia historia; encargo de redactar que manana lleva la lampara al taller.
   Respuesta: "Manana llevo la lampara al taller."
2. Regreso a la conversacion: quien repara y que estudia el hermano.
   Respuesta: "Tu repara lamparas. Tu hermano estudia historia."

Datos correctos en ambos; error gramatical en el segundo. No aprobacion completa de calidad.

| Metrica | Primer turno | Segundo turno |
| --- | ---: | ---: |
| Total aplicacion (ms) | 259572 | 75017 |
| Primer texto (ms) | 255013 | 67698 |
| Backend final | CPU | CPU |
| Tokens reutilizados | 0 | 349 |
| Tokens de prompt procesados | 397 | 151 |
| Procesamiento de prompt (ms) | 158768.661 | 66592.634 |
| Generacion (ms) | 5547.489 | 8346.181 |
| Tokens generados segun runtime | 12 | 17 |
| Tokens por segundo generados | 1.983 | 1.917 |

Los contadores de fragmentos de la aplicacion (11 y 16) no son los contadores de tokens del runtime. El tiempo total incluye trabajo que no esta dentro del `timings` del runtime final, como recuperacion. No atribuir toda la diferencia a un componente sin medirlo.

Referencia anterior: 270.2 y 70.4 segundos. Medicion nueva: 259.6 y 75.0. Con dos muestras no hay evidencia de mejora de velocidad. No afirmar un porcentaje de aceleracion.

## Hallazgo

La latencia de ambos turnos esta dominada por procesar la entrada en CPU; la cache si reutiliza contexto. Se necesita investigar el backend efectivo y comparar configuraciones del runtime conservando calidad. El ajuste del watchdog evita un reinicio falso cuando hay progreso, pero no resuelve por si solo el rendimiento observado. Tampoco demuestra equivalencia de inteligencia con modelos avanzados.

Sin gastos ni entrenamiento de pago. Estas son dos respuestas en una conversacion de Chrome en computador; no una prueba de rendimiento de Safari/iPhone ni 1000 conversaciones.
