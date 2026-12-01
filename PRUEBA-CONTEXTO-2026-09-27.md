# Contexto compacto y prueba real de Chrome

Release publicado: `c2bfcaaaa456`. Cloudflare: `6645963c`.

## Cambio

Instrucciones generales en `src/system-prompt.js`, sin respuestas por tema. Se conserva el modelo Qwen3-4B-Instruct-2507 Q4_K_M, sus pesos y el formato de historial. Las instrucciones compactas mantienen identidad, correcciones, restricciones de materiales, incertidumbre, limites de imagen/OCR, documentos como datos y limites de orientacion medica. El modo voz mantiene su indicacion adicional de brevedad.

## Comparacion local

`scripts/evaluate-system-20260927.mjs` produjo `.local/system-comparison-20260927.json`: ocho historiales fijos por dos variantes, 16 respuestas nativas CPU, seed 42. El informe conserva los mensajes exactos de ambas variantes. No equivale a 16 conversaciones independientes, una prueba de Safari ni tiempos de navegador.

La variante compacta reduce 122 tokens de entrada por caso. La explicacion del ventilador incorpora evaporacion; la correccion familiar conserva mejor el sujeto, aunque usa primera persona. Ambas variantes fallan en autoria con Noelia, piezas insuficientes y atribucion de pensamientos ajenos. Ambas dan procedimientos deficientes e incompletos para recalentar sopa (limite de 180 tokens en esta comparacion). La logica y el mensaje por encargo son correctos en ambas. No hay prueba de mejora general de inteligencia.

## Validacion automatizada

- 76 pruebas unitarias aprobadas.
- 24 pruebas de navegador aprobadas.
- 36 hashes de produccion coincidentes.
- Arranque, cabeceras y vista movil de produccion verificados en Chromium y WebKit; recarga offline y calculo verificados en Chromium.

## Chrome del usuario

Vista movil solicitada de 440 x 956 en computador, NO iPhone fisico. Conversacion nueva con preguntas enviadas mediante el compositor, sin modificar respuestas. Captura guardada en `PRUEBA-CHROME-2026-09-27.png`; el tamano habitual de Chrome se restauro despues.

1. Pregunta: por que un ventilador refresca sin fabricar aire frio, en tres frases. Respuesta: mueve el aire, facilita evaporacion del sudor y da sensacion de frescor. Correcta en lo principal. Total 216195 ms; primer texto 186814 ms; CPU; 257 tokens de prompt, 96035.651 ms de procesamiento; 67 tokens generados en 30271.804 ms. La diferencia respecto al total incluye costes externos al runtime final; no atribuirla completamente a un componente sin medirlo.
2. Seguimiento: habitacion vacia y cerrada, en dos frases. Respuesta: no baja la temperatura, solo mueve el aire. Correcta en lo principal, pero omite el calentamiento del motor y afirma de forma demasiado absoluta que no modifica la temperatura. Total mostrado 100.4 s.
3. Cambio de tema: todas las cajas del estante A son rojas; encontrar una caja roja fuera no demuestra su procedencia. Respuesta correcta: el color no es evidencia suficiente, otras cajas pueden ser rojas. Cumple las dos frases. Total mostrado 89.7 s.

No calcular porcentajes de aceleracion respecto a preguntas distintas de rondas anteriores. La reduccion de tokens esta medida; la experiencia sigue siendo demasiado lenta.
