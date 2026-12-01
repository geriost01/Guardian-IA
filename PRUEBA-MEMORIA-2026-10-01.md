# Memoria conversacional: correccion publicada

Fecha: 2026-10-01. Version publica: `aca9517c603d`.
Despliegue Cloudflare: `bf88d144`.

## Cambio

Las respuestas largas del asistente podian desplazar instrucciones breves del usuario fuera del contexto. Ahora se reserva espacio para conservar un historial compacto de mensajes del usuario, respetando su orden y el presupuesto existente. No se agregaron respuestas predeterminadas, modelos ni descargas. Se mantiene el mismo modelo local.

## Verificacion

- 90 pruebas unitarias aprobadas, incluida una regresion que falla sin la correccion.
- 39 pruebas de navegador aprobadas en la compilacion publicada.
- Verificacion posterior a la publicacion: los 36 archivos publicos coinciden por SHA-256 con la compilacion local.
- Chromium en produccion: recarga sin internet y calculo aprobados.
- Chromium y WebKit en produccion: inicio, cabeceras de seguridad y disposicion movil aprobados. Esto no equivale a una prueba en un iPhone fisico.

## Evaluacion de respuestas

Se reconstruyeron los historiales originales de la evaluacion de 100 mensajes. En 98 casos la entrada del modelo no cambio. Se regeneraron los dos casos con entradas diferentes, usando historiales originales fijos, no conversaciones completas regeneradas.

En el ultimo caso LEGO, el modelo recupero los ladrillos 2x4 y las placas 2x8 previamente olvidados. Todavia omitio que quedaba una sola placa y nego incorrectamente haber hecho suposiciones anteriores. La otra respuesta siguio exagerando la estabilidad de la estructura. No corresponde afirmar que estos casos quedaron completamente resueltos ni asignar un nuevo porcentaje global.

Evidencia: `.local/dialogue-memory-replay-20261001.json`.

La variante experimental de formato nativo tambien completo 30 turnos en seis conversaciones. Persistieron errores de identidad, compatibilidad de componentes y seguimiento de restricciones; no se adopto. Evidencia: `.local/dialogue-native-only-20261001.json`.

## Limites y prueba manual pendiente

Al intentar continuar la prueba manual el 2026-10-01, la herramienta solo detecto el navegador interno de Codex y MCP Apps: Chrome del usuario no estaba conectado. No se realizo una nueva conversacion manual en Chrome para esta version ni se creo un historial de prueba alli.

Las mediciones de inferencia nativa no representan latencia de Safari ni del iPhone. Las pruebas automatizadas de funcionamiento sin internet no certifican la calidad de una conversacion generada sin internet en un dispositivo fisico.

Esta es una correccion concreta de memoria, no una version definitiva de inteligencia general. Los errores de razonamiento, conocimiento y atribucion de identidad documentados en la evaluacion anterior siguen siendo problemas abiertos.
