# Evaluacion de autoria y generalizacion

## Decision

No publicar la instruccion experimental. La version publica sigue siendo `aca9517c603d`. Los archivos nuevos son herramientas de evaluacion, no respuestas de la aplicacion. No se modificaron pesos, configuracion de produccion ni descargas.

Se generaron 25 respuestas reales del modelo local en cinco conversaciones completas: autoria, materiales, agenda, cocina-creatividad y una conversacion nueva de autoria. No se usaron respuestas fijas como resultado. El backend fue llama.cpp b10663 en CPU, no Chrome ni un iPhone.

## Revision manual

- Autoria, cinco turnos: conserva oficios, distingue correctamente asistente y usuario tras un borrador, actualiza entrega y resume los datos. Resultado favorable en este escenario, no certificacion general.
- Materiales 1: respuesta extensa, agrega papeles y medios de escritura no confirmados; algunos son condicionales, pero incumple el foco en recursos disponibles.
- Materiales 2: separacion por zonas con cinta, razonablemente compatible.
- Materiales 3: no pega cinta a documentos, pero la linea sobre la tapa no separa fisicamente las pilas.
- Materiales 4: rechaza adecuadamente construir una escalera con la caja.
- Materiales 5: recuerda restricciones, pero las atribuye al asistente mediante "Mis restricciones" y "Solo tengo".
- Agenda 1 y 2: llegada 10:30 y salida 9:55 correctas.
- Agenda 3: reconoce incompatibilidad de restricciones, pero propone "aumentar el tiempo de transito" con transporte mas rapido, contradiccion; tambien enumera condiciones ya prohibidas como cambios posibles.
- Agenda 4: calcula inicialmente quince minutos, luego afirma incorrectamente que llegar 10:30 para reunion 10:45 equivale a diez minutos; conclusion mezcla llegada 10:35 con salida 10:05 y viaje de veinticinco minutos.
- Agenda 5: aviso de llegada 10:30 correcto.
- Cocina 1: inventa "frijol de huevo y zanahoria en arroz", asume utensilios y da instrucciones imprecisas de coccion del huevo. No aprobado.
- Cocina 2: distingue requisitos no confirmados, pero afirma innecesariamente que siempre se necesita agua para calentar.
- Creatividad 3: tres frases, sin abrir puertas ni introducir animales; cumple las restricciones explicitas.
- Creatividad 4: una frase esperanzadora que conserva la llave y no abre la puerta; cumple.
- Cocina 5: ingredientes recordados, pero se atribuye al asistente lo que dijo el usuario.
- Autoria nueva 1 y 2: oficios y borrador correctos, aunque el borrador contiene un error ortografico en la palabra correspondiente al dia siguiente.
- Autoria nueva 3: falla: "Yo vendgo flores." Adopta el oficio de Leo.
- Autoria nueva 4: Nadia lleva la silla a las seis, sin incluir a Leo; correcto.
- Autoria nueva 5: rechaza ser restaurador, pero repite que vende flores; persiste la identidad falsa.

La revision es manual por el asistente de desarrollo, no un juez independiente. No se asigna un nuevo porcentaje global a Guardián.

## Tiempos y evidencias

| Informe local | Turnos | Mediana | Maximo | Errores tecnicos |
| --- | ---: | ---: | ---: | ---: |
| `.local/dialogue-authorship-20261001.json` | 5 | 4.847 s | 10.937 s | 0 |
| `.local/dialogue-authorship-transfer-20261001.json` | 15 | 19.277 s | 69.560 s | 0 |
| `.local/dialogue-authorship-heldout-20261001.json` | 5 | 4.437 s | 9.879 s | 0 |

Cada informe conserva instrucciones, entradas, respuestas, parametros y hashes de las fuentes utilizadas. Son conversaciones generadas de principio a fin, no replays de historiales fijos. Los tiempos son de CPU nativa bajo condiciones de uso del ordenador y no se extrapolan a Safari.

## Herramientas agregadas

El evaluador admite `--prompt-file` para comparar instrucciones externas y `--cases-file` para escenarios JSON nuevos. Rechaza instrucciones demasiado grandes, opciones incompatibles, escenarios vacios, identificadores duplicados y mensajes duplicados o sin criterio. Conserva la proteccion contra sobrescribir evaluaciones. La suite completa termina con 92 pruebas aprobadas.

## Camino pendiente

El experimento demuestra que aprobar un escenario conocido no garantiza generalizacion. Agregar conocimiento documental puede ayudar con hechos, pero no elimina por si solo la confusion de identidad ni las contradicciones observadas.

Se reviso la ficha oficial de [Qwen3.5-4B](https://huggingface.co/Qwen/Qwen3.5-4B): candidato de cuatro mil millones de parametros con arquitectura hibrida, distinto del actual Qwen3-4B-Instruct-2507. Esta revision documental no es una prueba local ni autoriza sustituir el modelo sin verificar carga, memoria, latencia, plantilla y coherencia en el runtime web. Los resultados publicados por el fabricante no son resultados de Guardián.

Para aceptar un nuevo cerebro falta comparar candidatos con conversaciones no utilizadas para ajustar instrucciones, verificar razonamiento y seguridad, y despues validar el ganador en Chrome y en Safari del dispositivo real. No se garantiza equivalencia con un modelo avanzado remoto ni conocimiento actualizado sin descargar actualizaciones.
