# Guardian: espontaneidad, perspectiva y logica

Fecha local: 2 de octubre de 2026, America/Bogota.

## Alcance real

Ocho mensajes nuevos enviados mediante los controles de tu Chrome, repartidos entre dos chats nuevos. Ademas, dos evaluaciones nativas de doce turnos cada una, con cuatro escenarios de tres turnos. Son 32 respuestas generadas, no 32 conversaciones distintas, ni cien pruebas de Chrome.

Version publica probada: `151c1c20601e`. No se publico una version nueva en esta ronda: la instruccion candidata se rechazo. No se cambiaron pesos, temperatura ni biblioteca de produccion. No se lanzaron servicios de pago.

## Chrome: conversacion coloquial y ficcion

Chat de prueba: `8b13b628-71cd-4a66-b93f-27a4b756fc77`. Las conversaciones anteriores no se modificaron.

| Turno | Peticion | Evaluacion manual | Total |
| --- | --- | --- | --- |
| 1 | Ocurrencia sobre ir por pan y volver con una planta | Sigue el tema y genera humor, pero la imagen de flores de pan es forzada | 58,3 s |
| 2 | Borrador para Ivo, corrigiendo que la planta fue regalada | Conserva correccion, destinatario y pan pendiente | 40,8 s |
| 3 | Terminar el borrador y distinguir usuario/asistente | Identifica a Dalia, pero usa una frase torpe sobre no redactar y no cumple una sola frase | 28,2 s |
| 4 | Microhistoria de vender nubes y pagar con cucharas | Inventa una historia pertinente y breve, con desenlace | 38,7 s |
| 5 | Volver a los hechos anteriores al cuento | Conserva regalo y pan, pero adopta primera persona: me falta | 26,8 s |
| 6 | Aclarar que debe contestar como asistente | Falla: dice a mi me falta el pan | 18,7 s |

Las seis respuestas tienen `mode: model`, `backend: cpu` y `sources: []`. No fueron extraidas de una referencia local ni insertadas por el evaluador. Esto acredita generacion contextual en estos turnos; no acredita una voluntad humana ni inteligencia general suficiente.

Datos completos, con tiempos del primer texto y contenido exacto: `.local/chrome-spontaneity-20261002.json`. Evidencia visible del fallo: `PRUEBA-PERSPECTIVA-CHROME-2026-10-02.jpg`.

## Chrome: otra conversacion de logica

Con una impresora, dos trabajos consecutivos de 18 y 27 minutos no caben en 40: respondio correctamente que necesitan 45. Tras corregir el segundo a 17, calculo 35 minutos y cinco de margen, tambien correctamente. Tiempos: 18,9 y 44,8 segundos.

Datos: `.local/chrome-planning-20261002.json`. Tampoco consulto referencias; ambas respuestas fueron generadas por el modelo. Se dejo ese chat abierto. No se cambio la conexion ni el tamano del navegador en esta ronda. No es una prueba del iPhone fisico.

## Comparacion de una instruccion general

El candidato, guardado solo para evaluacion en `scripts/evaluation-perspective-prompt.txt`, pide responder desde el rol del asistente fuera de un borrador, no adoptar necesidades del usuario y distinguir ficcion de hechos. No incluye nombres, objetos ni respuestas de las pruebas.

Los cuatro escenarios nuevos usan Nerea y un guante, Omar y huertas, Vera y un paraguas, y lotes de una maquina. No repiten los mensajes exactos de Chrome. Estan en `scripts/dialogue-perspective-cases.json`, junto con criterios semanticos, no cadenas de respuesta obligatorias. Ese archivo no se incorpora a la aplicacion ni se usa para entrenar.

Se ejecutaron conversaciones completas, conservando las respuestas reales generadas en cada rama. Modelo y parametros de muestreo identicos, semilla 42 en el evaluador nativo. No se rellenaron historiales con respuestas ideales. Los informes incluyen hashes del codigo, casos y candidato.

- Base: `.local/dialogue-perspective-baseline-20261002.json`.
- Candidato: `.local/dialogue-perspective-candidate-20261002.json`.

Resultado: RECHAZADO.

En ambas versiones, al terminar el borrador de Nerea, el modelo dijo que el mismo seguia buscando su guante. Ambas omitieron contestar si podian ayudar a redactar mas adelante en el caso de Omar. El candidato tampoco elimino la confusion de primera persona.

Ademas, el candidato afirmo que 29 minutos exceden un plazo de 40. Aunque concluyo correctamente que 16 mas 29 necesitan 45, esa justificacion contiene un error matematico que la base no produjo. Los turnos siguientes conservaron los totales correctos de 35 y la prohibicion de solapar lotes. La ficcion no sustituyo el prestamo del paraguas en la respuesta final de ninguna version.

## Conclusion

Guardian ya genera historias y respuestas nuevas: el problema no es que estos mensajes activen guiones escritos. El fallo comprobado es que el modelo puede seguir imitando la voz del usuario despues de un encargo, incluso cuando se le pide corregirse. Anadir instrucciones por si solo no resolvio ese comportamiento y produjo otra incoherencia.

Por eso no se sustituyeron palabras de respuestas generadas ni se introdujo una regla del tipo detectar pan y contestar te falta. Se mantiene produccion y se conservan los casos y datos para evaluar alternativas generales. Esta ronda tampoco demuestra mejora de velocidad: Chrome sigue respondiendo por CPU y los tiempos observados siguen siendo largos.
