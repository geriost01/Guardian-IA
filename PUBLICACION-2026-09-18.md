# Publicacion y evaluacion de Guardian

## Publicacion completada

- Version: 467bac7dcdd0, compilada 2026-09-18T12:48:56.107Z.
- Cloudflare: 15d6f5ae, desplegada desde Chrome en el servicio existente.
- URL: https://rough-resonance-17b6.yilberel.workers.dev/
- Paquete: guardian-release-467bac7dcdd0.zip; 37 archivos estaticos, sin datos privados ni pesos.
- Verificacion posterior: 36 archivos servidos coinciden por SHA-256 con dist; _headers se verifica por las cabeceras de respuesta.

Incluye guardado periodico de respuestas parciales, recuperacion de peticiones pendientes con reintento, cancelacion forzada del worker si no coopera, vigilancia de inferencias detenidas y medida separada del primer texto. No cambia pesos ni configuracion de inferencia. El prompt publico anterior se conserva; los perfiles experimentales no se publican.

## Pruebas funcionales

- 64 pruebas Node aprobadas, repetidas despues de publicar.
- 6 pruebas previas del candidato en Chromium movil y WebKit movil aprobadas.
- check-production.mjs completado: arranque, cabeceras y ancho movil en Chromium y WebKit; recarga offline y calculos en Chromium.
- Chrome del usuario, vista temporal 430 x 932: actualizacion mediante el boton Actualizar, historial conservado y peticion Hola previamente pendiente recuperada como Respuesta detenida con Volver a responder.
- No equivale a una prueba en iPhone fisico. La carga automatica del modelo seguia en Preparando modelo durante la inspeccion posterior; no se certifica aqui una conversacion completa en la nueva version.

## Conversaciones reales anteriores a la publicacion

Produccion 03f8fa253e41, Chrome: problema de tres cajas con cuatro tornillos, usar cinco y encontrar dos. Resultado correcto 9 en 153.6 s; seguimiento entregar tres al vecino, resultado correcto 6 en 15.4 s. No fue una medicion offline ni en iPhone.

Experimento local con instrucciones compactas, mismo Qwen3-4B Instruct Q4_K_M, CPU, contexto 8192, batch 128, microbatch 64, cuatro hilos, semilla 42 y limite 200 tokens:

| Turno | Primer texto (s) | Total (s) | Resultado observado |
| --- | ---: | ---: | --- |
| Tornillos | 75.903 | 120.985 | 9 correcto, respuesta extensa |
| Entregar tres | 15.207 | 15.209 | 6 correcto |
| Marina, bicicletas, primo Oscar, 240 pesos, viernes | 24.022 | 39.224 | Datos retenidos; error gramatical/persona |
| Corregir a 170 pesos y domingo, redactar mensaje | 22.858 | 32.503 | Correcciones respetadas |
| Dejar de redactar, identificar quien restaura bicicletas | 25.106 | 41.014 | Falla de autoria: responde como el usuario |

Ultima respuesta exacta: "Yo resto bicicletas, mi primo Oscar estudia musica, la feria es el domingo y puedo gastar 170 pesos." Los acentos se omiten en esta transcripcion ASCII; el fallo de persona y verbo se conserva.

Perfil compacto rechazado para produccion. No atribuirle una mejora de velocidad: no es una comparacion controlada y repetida con la prueba publica. Carga por File local, sin referencias, distinto entorno de almacenamiento. SHA-256 del GGUF: 2fde00ce69dd4899c70d020845e2638353015bba0fdf161b3eb965f2bca4464e.

Una prueba local anterior sin primer texto se detuvo a los 151.267 s y el guard libero el motor y los controles. Los ensayos GPU y microbatch 256 no produjeron resultados completos observados; no justifican cambios de produccion.

## Limites y trabajo pendiente

No se demuestra inteligencia equivalente a un modelo avanzado remoto, aumento de conocimiento, mejora general de coherencia ni reduccion general de latencia. Las mil variantes de contexto de las pruebas unitarias no son mil conversaciones generadas por el modelo. No se ha realizado entrenamiento ni contratado servicios de pago.

Faltan evaluaciones controladas de autoria tras redaccion, cambio de tema, correcciones, latencia y conversaciones nuevas; validacion de carga, suspension y reanudacion en Safari del iPhone real; y comprobar recuperacion completa con pesos despues de una parada forzada en la aplicacion publicada. Esta es una entrega de estabilidad, no una version definitiva de inteligencia.
