# Compatibilidad GPU y prueba real de Chrome

Version publicada: `be82455ea117`. Despliegue Cloudflare: `60a4e76a`.

## Cambio

El motor comprueba `shader-f16` antes de intentar ggml-WebGPU. Un adaptador
sin esa capacidad usa CPU directamente. No se cambiaron pesos, modelo,
conocimiento ni respuestas. Los equipos compatibles conservan la ruta GPU.
La decision queda registrada en `gpuSupport` junto con los tiempos.

Referencia tecnica: https://github.com/ggml-org/llama.cpp/issues/23844

## Verificacion

- 79 pruebas unitarias aprobadas.
- 27 pruebas de navegador aprobadas (Chromium, Chromium movil, WebKit movil).
- Produccion: 36 archivos coinciden con SHA-256 local.
- Produccion: recarga offline y calculo en Chromium; arranque, cabeceras y
  disposicion movil en Chromium y WebKit aprobados.
- Chrome del usuario, viewport 440 x 956: actualizacion aplicada, cache
  `guardian-shell-v2-be82455ea117`, modelo descargado conservado.
- Dos respuestas reales, no 1000 conversaciones. Las pruebas automatizadas
  usan fixtures y no acreditan inteligencia del modelo.

## Conversacion real

Pregunta: "Por que un ventilador me refresca si no fabrica aire frio?
Responde en tres frases." (en el navegador se usaron tildes y signos).

Respuesta: "Un ventilador no crea aire frio, pero mueve el aire existente
alrededor de tu cuerpo. Esto aumenta la evaporacion de sudor, que es un
proceso que enfria la piel. Por eso te sientes refrescado, aunque el aire
en si no este frio."

Tiempo total: 156376 ms. Primer texto: 119188 ms. CPU; motivo
`missing-shader-f16`. Prompt: 257 tokens, 118008.284 ms. Generacion:
38312.196 ms, 1.775 tokens/s. Cache inicial: 0.

La misma pregunta en la version anterior tardo 216195 ms. Esta unica
comparacion no controla carga del equipo ni temperatura: demuestra la
seleccion correcta de CPU, no una aceleracion universal del 28%.

Seguimiento: "Entonces, si lo dejo encendido en una habitacion vacia y
cerrada, baja la temperatura? Contesta en dos frases, sin repetir lo
anterior." (texto original con tildes y signos).

Respuesta: "No, dejar el ventilador encendido en una habitacion vacia y
cerrada no baja la temperatura. Solo mueve el aire existente, sin modificar
su temperatura ni generar enfriamiento."

Tiempo: 117.9 s (antes 100.4 s). Mantiene el tema y la conclusion principal,
pero omite el calor que aporta el motor y afirma de forma demasiado absoluta
que no modifica la temperatura. No se incorporo una respuesta prefabricada.

## Limites pendientes

La CPU sigue siendo demasiado lenta. El cambio no demuestra mejora de
razonamiento general. Persisten fallos documentados de autoria y restricciones
materiales en otras evaluaciones. No es una version definitiva ni equivalente
a un modelo avanzado remoto. Falta validacion fisica en el iPhone del usuario;
Chrome con viewport movil y WebKit automatizado no sustituyen Safari en iOS.

Captura: `PRUEBA-GPU-2026-09-27.png`.
