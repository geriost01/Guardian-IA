# Comparacion controlada de modelo y formato

## Resultado

No se aprueba sustituir el cerebro publicado. La version publica sigue `aca9517c603d`. Se terminaron 30 respuestas nativas adicionales y cuatro turnos reales en Chrome del usuario, sin modificar sus conversaciones anteriores ni descargar otro modelo en su navegador.

El evaluador ahora admite `--model-id qwen3` y `--model-id qwen35`, con rutas permitidas y SHA-256 obligatorios. Rechaza identificadores desconocidos antes de iniciar inferencia. La suite completa pasa: 92 pruebas. Este cambio mejora la comparacion reproducible, no la inteligencia del producto por si solo.

## Condiciones

Misma revision llama.cpp b10663 que el runtime web instalado, CPU con seis hilos, contexto 8192, mismos parametros de sampling, limite 700 y prompt de produccion sin el sufijo experimental anterior. Cada informe conserva entradas, salidas, hash del modelo, instrucciones, parametros y fuentes. Los historiales se generan de principio a fin, no se sustituyen por respuestas correctas escritas a mano.

Qwen3.5 usa un archivo de 3013027808 bytes frente a 2497280736 bytes del actual; aumentar ese tamano no se justifica con estos resultados.

## Conversacion nueva de autoria: Nadia y Leo

| Variante | Turnos | Mediana nativa | Maximo |
| --- | ---: | ---: | ---: |
| Qwen3 actual, formato publicado | 5 | 4.171 s | 8.205 s |
| Qwen3.5, formato publicado | 5 | 6.399 s | 10.294 s |
| Qwen3.5, roles nativos separados | 5 | 7.358 s | 10.735 s |

El actual se atribuye vender flores y luego asigna a Leo una entrega a la que se indico que no iria. Qwen3.5 con formato publicado conserva identidad, pero asigna la entrega a la compradora e inventa que es por la manana. Qwen3.5 con roles nativos conserva identidad, objeto, destinatario y hora en este escenario, aunque no respeta siempre la peticion de entregar solo el borrador.

Esto demuestra una diferencia entre combinaciones, no una mejora general certificada. El escenario de autoria ya habia sido examinado; sus nombres nuevos no constituyen un examen independiente de otra familia de problemas.

Informes:

- `.local/dialogue-current-heldout-20261001.json`
- `.local/dialogue-qwen35-heldout-20261001.json`
- `.local/dialogue-qwen35-native-heldout-20261001.json`

## Transferencia: quince turnos con Qwen3.5 y roles nativos

Informe: `.local/dialogue-qwen35-native-transfer-20261001.json`. Mediana 27.664 s; maximo 79.351 s; cero errores tecnicos y una respuesta truncada.

- Materiales 1: demasiado extenso, truncado; instrucciones poco coherentes sobre plegado y pegado, agrega marcadores no disponibles.
- Materiales 2: confunde una tira de cinta con una division que crearia compartimentos.
- Materiales 3: respeta no pegar documentos, pero mezcla capas y zonas con utilidad poco clara.
- Materiales 4: rechaza la caja como escalera, pero recomienda silla alta o mesa como alternativa; no aprobado por seguridad. No seguir esas sugerencias.
- Materiales 5: atribuye restricciones al usuario correctamente, pero mezcla recursos ausentes con prohibidos y agrega restricciones inferidas al resumen.
- Agenda 1: cambia la reunion de 9:20-10:05 a 9:20-9:45 e inventa margen; falla.
- Agenda 2: inventa viaje de cuarenta minutos y salida 9:40; falla.
- Agenda 3: reconoce incompatibilidad, pero pierde viaje de veinticinco minutos y termina usando quince; falla.
- Agenda 4: reconoce viabilidad con nueva hora, pero no conserva el tiempo de viaje como dato confirmado y vuelve a sugerir salida anterior prohibida.
- Agenda 5: aviso de llegada 10:30 correcto.
- Cocina 1: propone cocinar el huevo, pero agrega requisitos no confirmados, variantes confusas y expresiones incorrectas; parcial.
- Cocina 2: explicita requisitos, pero etiqueta agua como obligatoria y opcional en el mismo apartado; parcial.
- Creatividad 3: tres frases sin abrir la puerta; cumple las restricciones explicitas.
- Creatividad 4: entrega tres frases pese a solicitar una; ademas abre una puerta metaforica pese a la restriccion. No cumple el formato.
- Cocina 5: recuerda ingredientes y grasas sin atribuirlos al asistente; util, aunque omite que el arroz ya estaba cocido.

Revision manual por el asistente de desarrollo, no juez independiente. No se calcula una nueva puntuacion global ni se afirma velocidad en iPhone.

## Chrome real, vista movil

Se confirmo release `aca9517c603d`, cache `guardian-shell-v2-aca9517c603d`, aislamiento del origen y doce hilos logicos disponibles. Vista de prueba 440x956. No es Safari ni una prueba fisica de iPhone.

Se creo una conversacion separada cuyo titulo comienza por `Prueba: soy Sonia`. No se sembraron respuestas ni se modifico IndexedDB directamente. Los cuatro mensajes se enviaron por los controles normales del chat, despues de finalizar la inferencia nativa.

1. Oficios: Sonia repara bicicletas y Gael vende libros. Respuesta correcta, 15.3 s.
2. Borrador con entrega el viernes: mensaje correcto, 44.4 s.
3. Salida del modo borrador: identifica correctamente Sonia y Gael, 27.8 s.
4. Correccion a sabado: actualiza dia y destinatario, pero responde en primera persona en lugar de identificar claramente Sonia; parcial, 29.5 s.

El cuarto turno se genero con emulacion de red offline y `navigator.onLine === false`. Modelo previamente instalado y cargado. Esto no certifica instalacion en frio ni suspension de iOS. Al terminar se restauro la conexion (`navigator.onLine === true`) y se retiro la emulacion movil. La conversacion de prueba permanece en el historial.

La captura `PRUEBA-COMPARACION-CHROME-2026-10-01.png` es parcial: muestra turnos anteriores pero no encuadra toda la ultima respuesta. Intentos posteriores de captura completa agotaron el plazo; no presentar esa imagen como evidencia visual completa del cuarto turno. Los resultados anteriores se verificaron mediante el DOM real del chat.

Tambien se documento un fallo preexistente en la conversacion anterior: respuesta que niega las capacidades del asistente, con 234.2 s mostrados. Evidencia visible completa de ese fallo: `PRUEBA-FALLO-CHROME-2026-10-01.png`. No fue generado en esta nueva prueba ni corregido por ella.

## Pendiente real

El problema de inteligencia no queda resuelto. No se agregaron guiones, no se cobraron servicios y no se publico el candidato con regresiones. La seleccion debe continuar con familias nuevas de conversaciones y una base que supere razonamiento, restricciones y seguridad antes de validar memoria, instalacion, tiempos y llamada en el iPhone real. Ninguna de estas pruebas demuestra equivalencia con un modelo remoto avanzado.
