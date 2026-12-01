# Resultado de generalizacion: 100 mensajes nuevos

## Estado

No es una version definitiva. La version publica sigue siendo `151c1c20601e`: en esta ronda no se modifico ni publico el codigo del producto. Las alternativas evaluadas no demostraron una mejora general y se descartaron. No se entrenaron pesos ni se contrataron servicios de pago.

## Alcance y metodo

- 100 mensajes distintos, distribuidos en 20 conversaciones de cinco turnos. No son los mensajes de la bateria anterior.
- Cada conversacion utiliza las respuestas realmente generadas en los turnos previos, no respuestas ideales insertadas por el evaluador.
- Dos ejecuciones completas: formato publicado y una alternativa que separa la peticion actual del historial citado. Mismo modelo Qwen3-4B, pesos verificados, semilla y parametros de inferencia.
- Revision manual del asistente de programacion: correcto, parcial o incorrecto segun criterios por turno. No es una evaluacion independiente ni un porcentaje de inteligencia universal. Algunos parciales corresponden a instrucciones de estilo, no a errores de hechos.
- Una segunda alternativa con etiquetas de hablantes en espanol se probo en 12 turnos de transferencia. Tampoco resolvio la confusion de identidad y se descarto antes de ampliar la bateria.
- Cuatro mensajes adicionales enviados mediante la interfaz de tu Chrome a la pagina publicada. La inspeccion final y captura se hicieron a 440 x 956. Es Chrome de escritorio con inferencia CPU, no una medicion de Safari en un iPhone.

## Resultado nativo

| Medida | Formato publicado | Historial separado |
| --- | ---: | ---: |
| Correctos | 71 | 70 |
| Parciales | 15 | 13 |
| Incorrectos | 14 | 17 |
| Mediana por respuesta | 6.036 s | 6.101 s |
| Percentil 95 | 15.508 s | 21.139 s |
| Errores de ejecucion | 0 | 0 |
| Respuestas truncadas | 0 | 0 |

Entre las 100 parejas, 14 calificaciones mejoraron, 14 empeoraron y 72 permanecieron iguales. La alternativa no es una mejora neta: aumentaron los turnos incorrectos y el percentil 95 de tiempo. Estos tiempos pertenecen al ejecutor nativo del PC; no describen la experiencia en el navegador ni en el telefono.

Los fallos incluyen apropiarse de los datos del usuario despues de redactar un mensaje por encargo, mezclar ficcion con hechos, olvidar cantidades recibidas o corregidas, cancelar una tarea diferente a la solicitada, invertir comparaciones de medidas y contradecir restricciones al construir una secuencia de LEGO. La alternativa corrigio algunos casos pero introdujo otros, incluidos horarios y direccion del flujo de calor.

Durante la revision se corrigio un criterio, no una pregunta: que Dani preste una camara no demuestra que sea su propietario. Los 100 mensajes se conservaron sin cambios. Ambos resultados se calificaron con el criterio corregido; los archivos originales de ejecucion conservan sus metadatos y no se reescribieron para ocultar esta correccion.

## Contraste real en Chrome

Modelo local `qwen3-4b`, backend CPU. El navegador notifico ausencia de `shader-f16`. La conexion del navegador estaba activa; esta ronda no es una prueba nueva de desconexion. Los datos guardados corresponden exclusivamente a la conversacion creada para este ensayo.

| Turno | Datos y peticion | Respuesta real resumida | Esperado | Tiempo |
| --- | --- | --- | --- | ---: |
| 1 | Preparacion 4, Norte 22, Sur 11; consecutivos | Total 22 | 37 | 30.988 s |
| 2 | Cambiar Norte a 17; conservar lo demas | Total 17 | 32 | 74.612 s |
| 3 | Cancelar solo Sur; conservar preparacion | Total 4, dice que no quedan lotes | 21 | 43.953 s |
| 4 | Repetir explicitamente Norte 17 y preparacion 4 | Total 21 | 21 | 41.134 s |

El cuarto acierto es recuperacion despues de repetir los datos: no convierte los tres errores anteriores en seguimiento correcto. La latencia al primer token fue 14.397, 57.393, 33.506 y 31.463 segundos. En este PC, procesar el contexto constituye buena parte de la espera.

## Cambios realizados

Se agregaron las nuevas conversaciones, criterios y revision trazable; se amplio el resumidor para aceptar baterias externas sin sobrescribir informes historicos; se incorporo un formateador experimental solo al evaluador y pruebas para preservar contenido, autores y limites de contexto. Nada de ello se usa como catalogo de respuestas del producto.

La suite de software termino con 102 pruebas aprobadas, cero fallos. Eso verifica infraestructura y contratos de codigo, no certifica la calidad de las respuestas del modelo.

## Lo que falta

1. Una mejora del razonamiento y seguimiento de estado que se sostenga en conversaciones nuevas, no solo en las preguntas que ya conocemos. Cambiar el envoltorio del historial no fue suficiente en estas pruebas.
2. Reducir la latencia real de lectura del contexto y generacion sin recortar la informacion necesaria para responder bien.
3. Validar en el iPhone real Safari, almacenamiento y reanudacion al suspender la pantalla, ademas de conversaciones por voz. La emulacion de dimensiones en Chrome no sustituye ese ensayo.
4. Evaluacion adicional independiente o humana y una bateria de reserva no utilizada para elegir cambios. Estos 100 mensajes ahora sirven para regresion; ya no son un examen final desconocido.

Agregar referencias puede ampliar informacion consultable, pero estas pruebas no muestran que eso, por si solo, corrija identidad, memoria o razonamiento. No se recomienda publicar una candidata peor para aparentar avance.

## Evidencia local

- `EVALUACION-GENERALIZACION-2026-10-03.md`: revision detallada de los 200 turnos.
- `scripts/dialogue-generalization-100-cases.json`: los 100 mensajes nuevos y criterios.
- `scripts/dialogue-generalization-review-20261003.json`: calificaciones y criticas.
- `.local/dialogue-generalization-summary-20261003.json`: comparacion y huellas SHA-256.
- `.local/dialogue-generalization-baseline-20261002.json`: ejecucion original del formato publicado.
- `.local/dialogue-generalization-isolated-20261003.json`: ejecucion original de la alternativa.
- `.local/dialogue-perspective-labeled-20261003.json`: 12 turnos de la segunda alternativa descartada.
- `.local/chrome-generalization-20261003.json`: cuatro respuestas reales con tiempos y backend.
- `PRUEBA-GENERALIZACION-CHROME-2026-10-03.jpg`: captura nueva de la conversacion en vista movil.
