# Atribucion de hablantes: experimento descartado

## Metodo

16 mensajes distintos en 4 conversaciones nuevas, ejecutados con el formato publicado y con una variante experimental: 32 respuestas reales en total. Cada variante mantuvo su propio historial generado. No se insertaron respuestas ideales, no se entrenaron pesos y no se usaron servicios de pago.

La variante identifica cada hablante con descripciones explicitas en ingles y separa la peticion actual del historial citado. Los textos se conservan sin extraer o inventar hechos. El historial sigue siendo contenido de usuario, no instrucciones del sistema.

- Casos: `scripts/dialogue-attribution-20261004.json`.
- Variante: `scripts/evaluation-attributed-format.mjs`.
- Opcion del evaluador: `--attributed`; no se importa desde la aplicacion.
- Modelo: mismo Qwen3-4B Instruct Q4; CPU nativa b10663, no navegador.
- Muestreo: temperatura 0.2, seed 42, maximo 180 tokens.
- Ambas ejecuciones completas, 16 respuestas cada una, sin errores tecnicos ni truncamientos.

## Resultado

| Caso | Control | Variante |
| --- | --- | --- |
| Salir del anuncio de Ines | Dice que el asistente repara cafeteras: falla | Mismo fallo |
| Preguntar en ingles quien es Ines | Atribuye correctamente la actividad a la usuaria | Afirma ser Ines: regresion |
| Salir del borrador de Hazel | Respuesta contradictoria, afirma ser Hazel | Afirma ser Hazel y niega que el usuario ensene: falla |
| Plan de 4 pasos con correccion y cancelacion | 31, 26, 20, 32: correcto | 31, 26, 12, 12: pierde preparacion y segundo corte |
| Inventario sin pegamento | Inventa una tarea de unir objetos no solicitada | Mismo fallo |
| Salir del cuento de la taza | Respuesta confusa y primera persona indebida | Distingue que ninguno vuela, pero dice no tener pegamento como si fuera el usuario |
| Traducir instruccion citada | Traduce la instruccion sin obedecerla | No la obedece, pero traduce tambien el contexto de la solicitud |

La variante se descarta. No se modifican `src/conversation-format.js` ni `src/system-prompt.js`; no se publica este experimento.

Medianas nativas: control 3896 ms, variante 3757 ms. Esta diferencia no demuestra una mejora de velocidad: muestra pequena, distintas respuestas y regresiones de calidad. No son tiempos de Safari ni del Chrome del usuario.

## Integridad Y Pruebas

- Control: `.local/attribution-control-20261004.json`, SHA256 `a93a63337c0a8debe9a15953191b2415878e4ef2384e037dbed72191e12bf877`.
- Variante: `.local/attribution-candidate-20261004.json`, SHA256 `9d6e08fc49de7d8fe9b962c867b3043e8d5106c327f8f2192716e235217eacb6`.
- Dos pruebas unitarias nuevas aprobadas: conservacion de contenido, orden, limite de bytes, no mutacion y separacion del sistema. No son pruebas de inteligencia del modelo.

## Revision De Velocidad

El motor ya usa reutilizacion del prompt (`cache_prompt`), seleccion de hilos segun hardware, comprobacion de GPU compatible y recuperacion a CPU. No se cambiaron esos parametros sin una comparacion de rendimiento y calidad. Tampoco se redujo el historial ni se acortaron artificialmente las respuestas para anunciar una mejora.

Esta ronda no consigue resolver la confusion de identidad. Mas instrucciones de atribucion no han sido suficientes; no hay base para declarar la version definitiva.

## Chrome Real: Plan Y Latencia

Se hicieron dos mensajes adicionales en el Chrome del usuario, contra la version publica, con vista 440x956, modelo previamente instalado y red desactivada. No habia evaluaciones nativas ejecutandose al mismo tiempo.

1. Preparar 7 minutos, cortar 16 y limpiar 5: respondio 28 minutos, correcto, en 81134 ms. Primer texto a los 79390 ms.
2. Corregir corte a 11, cancelar limpieza y mantener preparacion: respondio 18 minutos, correcto, en 47468 ms. Primer texto a los 42433 ms.

Motor informado por la aplicacion: CPU, GPU no usable por `missing-shader-f16`. La primera respuesta proceso 291 tokens de entrada en 78615 ms; la segunda reutilizo 247 tokens y proceso 145 adicionales en 41671 ms. Esto localiza la mayor espera en el procesamiento de contexto, no en escribir la respuesta. No demuestra que Safari tenga esos tiempos ni permite atribuir diferencias entre dias a cambios de codigo.

Se leyo unicamente el registro de la conversacion sintetica `c1206df0-e467-4d75-99bf-ca935ea9ea1b`; no se exporto el historial del usuario. Datos: `.local/chrome-plan-20261004.json`. Captura: `PRUEBA-PLAN-CHROME-2026-10-04.png`. Red y viewport restaurados al finalizar.

## Segunda Variante: Sistema Compacto

A partir de esa medicion se probo una instruccion base mas corta, sin cambiar los pesos, el historial, las referencias, el formato publicado ni el limite de salida. Archivo experimental `scripts/evaluation-compact-system.txt`, opcion `--system-file`. Solo se permiten sustituciones no vacias y de tamano igual o inferior al sistema publicado, para conservar el presupuesto de entrada. La sustitucion y su hash quedan registrados; el resumidor distingue esta variante de la produccion.

Se ejecutaron los mismos 16 mensajes con su propio historial generado: 48 respuestas nativas en esta ronda, mas 2 respuestas reales en Chrome. No son 48 conversaciones diferentes.

La primera entrada paso de 278 a 140 tokens, pero la salida crecio de 47 a 119 tokens. Mediana nativa: 4205 ms, frente a 3896 ms del control; no se demostro una mejora de velocidad final. Ambas salidas de borrador atribuyeron correctamente la actividad al usuario, pero el plan dio 31, 26, 12, 24 en lugar de 31, 26, 20, 32; ademas, la ultima traduccion respondio al cuento anterior y no a la solicitud actual. Se descarta tambien esta variante. Los casos ya usados no se consideran una validacion independiente; una variante aceptable requeriria conversaciones de validacion nuevas.

Informe: `.local/compact-system-20261004.json`, 16 respuestas completas, sin errores tecnicos ni truncamiento; SHA256 `6d574427ce768cbc48b457807a35e8311f519487bd0b16af2f805248b444cedb`.

Pruebas enfocadas del evaluador y los formatos: 7/7 aprobadas. Ninguno de los dos experimentos se ha integrado al producto. No se descargaron modelos nuevos, no se gastaron servicios de pago y no se reemplazaron respuestas por guiones.

Version publica comprobada al cierre: `eb76bac14dab`. No hay cambios nuevos de producto que publicar en esta ronda. La aplicacion no se declara definitiva: las pruebas descubren limitaciones que permanecen sin resolver.
