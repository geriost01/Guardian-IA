# Revisión de calidad — 20 de noviembre de 2026

## Cambio aplicado

Cuando el último mensaje es únicamente una pregunta directa por el nombre del asistente, el contexto del modelo añade una indicación breve para que responda como Guardián. La indicación no se añade a preguntas combinadas, preguntas sobre otras personas ni solicitudes normales. No fija la respuesta completa ni modifica el historial guardado.

La comparación local del mismo Qwen3 4B con dos semillas produjo la respuesta correcta «Me llamo Guardián» en 4/4 consultas directas en español e inglés con la indicación. Sin ella, en español respondió «Qwen» en 2/2 y en inglés dio respuestas más largas. En los cuatro pares, la salida candidata tuvo 8 tokens y unos 0,56 s de generación; la versión actual produjo 13–39 tokens y unos 0,96–3,05 s. Es una muestra pequeña de CPU de escritorio, no una medición de Safari ni una garantía de velocidad en iPhone.

La indicación de nombre solo se activa para consultas directas. En pruebas se descartó añadir reglas generales de perspectiva al prompt: mejoraban algunos casos ingleses, pero seguían invirtiendo «yo/tú» en español, fallaban al retomar datos tras redactar en nombre del usuario y podían degradar preguntas con varios hechos. La pista nueva resuelve los ejemplos de contraste explícito medidos; otras formas de preguntar por la autoría siguen pendientes de más cobertura.

## Atribución «tú o yo»

Se añadió una pista de perspectiva en el idioma de la pregunta, solo cuando la pregunta actual compara explícitamente «tú o yo» / «you or me». Se adjunta al texto que ve el modelo después de corregir errores ortográficos; no modifica el mensaje guardado ni los turnos anteriores. No se activa por una pregunta sobre «Sara o yo», por preguntas combinadas sobre otros hechos o por una pregunta normal.

En la comparación local se probaron cuatro escenarios (pregunta directa en español, continuación después de un borrador, español coloquial con errores y una pregunta en inglés), con dos generaciones por escenario. La pista dio una atribución coherente en 8/8 respuestas candidatas y conservó el idioma. La versión sin pista se enredó o cambió indebidamente a la voz del usuario en varios controles españoles; las respuestas inglesas eran correctas pero más largas. La pista añade algo de contexto al prompt y el tiempo varió según el caso; estas muestras no demuestran una mejora uniforme de latencia ni representan el iPhone.

## Estado de verificación

- `npm test`: 222/222 pruebas aprobadas.
- `npm run build`: aprobado; release publicado `62348b0f6fd8`. La compilación conserva el shell offline pequeño y carga los runtimes grandes solo cuando se necesitan.
- Se añadieron pruebas para activar la indicación en español e inglés y comprobar que no se activa en solicitudes mixtas, preguntas sobre terceros o preguntas factuales.
- La evaluación de generación se ejecutó localmente en escritorio con el modelo Qwen3 4B cuantizado, dos semillas y controles manuales; no sustituye una evaluación amplia ni una prueba física en iPhone.

## Investigación y límites

La ficha oficial de [Qwen3‑4B‑Instruct‑2507](https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507) lo describe como un modelo de 4 mil millones de parámetros y de modo no pensante únicamente. Por eso activar una opción de “thinking” no es una mejora válida para este modelo. Las mejoras pequeñas de prompt deben demostrarse con los casos propios de Guardián, no asumirse a partir de benchmarks del fabricante.

[IFEval](https://arxiv.org/abs/2311.07911) propone evaluar seguimiento de instrucciones con criterios verificables en vez de depender solo de preferencias subjetivas. La siguiente evaluación útil para Guardián es un conjunto congelado y revisado de conversaciones para autoría, negaciones y correcciones, datos desconocidos, errores ortográficos, cambio y retorno de tema, inglés, brevedad y continuidad.

[Gemma 4](https://ai.google.dev/gemma/docs/core) ofrece variantes E2B/E4B diseñadas también para móvil/navegador, y publica formatos móviles y GGUF. La documentación de Google describe rutas de despliegue móvil basadas en LiteRT‑LM/MediaPipe; eso no la vuelve compatible automáticamente con el runtime `wllama` que usa la PWA actual. Conviene medirla como experimento separado en Safari/iPhone antes de considerar cambiar el modelo o descargar otros 2–3 GB.

## Próximo salto de calidad

El límite principal observado ya no es añadir más instrucciones generales: es la atribución de quién dijo o hizo algo en conversaciones largas, especialmente después de redactar mensajes en primera persona. Para avanzar sin regresiones, hace falta evaluar alternativas con conversaciones completas y retener solo cambios que mejoren los casos objetivo sin empeorar controles. También debe probarse generación real con el modelo instalado en Safari de un iPhone 17 Pro Max; los tiempos de escritorio no predicen ese resultado.
