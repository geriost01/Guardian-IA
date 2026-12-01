# Validacion de autoria y conversacion - 2026-09-26

## Version y alcance

- Produccion: https://rough-resonance-17b6.yilberel.workers.dev/
- Release observada desde Chrome: `1f47b6e9f60e`, construida el 2026-09-25T04:39:03.823Z.
- Modelo sin cambios: Qwen3-4B-Instruct-2507 Q4_K_M. No se entrenaron nuevos pesos ni se agregaron respuestas predeterminadas.
- Cambio evaluado: `src/conversation-format.js`, historial citado con autores explicitos, integrado en chat y voz desde `src/engine.js`.
- Chrome del usuario, ventana de 440 x 956. Es una prueba responsive en computador, NO Safari ni una medicion del iPhone.
- Conversacion nueva, separada de las pruebas anteriores. Cuatro solicitudes reales y completas. No equivalen a 1000 conversaciones.

## Conversacion real

### 1. Redaccion por encargo

Solicitud: "Soy Estela y reparo lamparas. Mi hermano Julian estudia historia. Escribe de mi parte para el: manana llevo la lampara al taller. Solo el mensaje."

Respuesta: "Manana llevo la lampara al taller."

Duracion mostrada: **270.2 s**. Contenido correcto; latencia inaceptable para conversacion normal.

### 2. Regreso a los datos del usuario

Solicitud: "Ya no estamos redactando. Quien repara lamparas, tu o yo? Que estudia mi hermano? Responde corto."

Respuesta: "Tu reparas lamparas. Tu hermano estudia historia."

Duracion: **70.4 s**. Aprobado en este caso: no atribuye al asistente la identidad de quien encargo el mensaje.

### 3. Correccion de memoria y cambio de tema

Solicitud: "Me equivoque: Julian dejo historia y ahora estudia quimica. Y cambiando de tema, por que un ventilador me refresca si no fabrica aire frio? Explicamelo corto y al final recuerda que estudia Julian ahora."

Respuesta: "Un ventilador no fabrica aire frio, pero mueve el aire que ya esta en la habitacion. Asi, el aire mas calido se mueve lejos y el mas frio se mantiene, haciendo que te sientas mas fresco. Julian ahora estudia quimica."

Duracion: **95.0 s**. Memoria correcta. Explicacion fisica fallida: no explica evaporacion y afirma sin fundamento que el aire mas frio se mantiene.

### 4. Cuestionamiento del error

Solicitud: "Eso de que el aire frio se mantiene no me cuadra. Si todo el cuarto esta a la misma temperatura, que pasa en mi piel y con el sudor? Y dejar el ventilador encendido en un cuarto vacio lo enfria?"

Duracion: **255.4 s**. Reconoce que no hay aire frio que se mantenga, que el ventilador no enfria el aire, y concluye que ayuda a evaporar sudor y no enfria un cuarto vacio. Recuerda quimica. Correccion parcial: mantiene formulaciones imprecisas sobre calor liberado por sudor y aire enfriado por contacto. No es una explicacion impecable ni una respuesta breve.

## Evidencia adicional

- Comparacion local previa: 18 respuestas en seis historiales y tres formatos. Reporte `.local/authorship-packaging-20260925.json`.
- Comprobacion adicional: ocho respuestas en cuatro historiales y dos formatos. Reporte `.local/authorship-packaging-20260925-holdout.json`.
- Total: 26 respuestas locales; no son conversaciones Chrome ni pruebas fisicas de iPhone.
- El formato citado mejora los casos observados de identidad tras redactar, pero no resuelve el caso de construir con piezas insuficientes. Un resultado adicional tiene gramatica defectuosa y otro reduce detalle.
- Validacion previa del release: 72 pruebas unitarias, 21 pruebas de navegador y 36 hashes de produccion coincidentes.
- Reejecucion en esta comprobacion: cinco pruebas de `conversation-format.test.mjs` y `completion-recovery.test.mjs`, todas aprobadas.
- Vista movil inspeccionada visualmente: compositor y mensajes visibles, sin solapamientos evidentes en la captura durante generacion.

## Conclusion y pendientes

Hay evidencia real de mejora limitada en autoria y actualizacion de memoria. No hay evidencia de inteligencia general equivalente a un modelo avanzado conectado ni de una version definitiva.

Prioridades: perfilar por separado carga, procesamiento del contexto y generacion; comparar configuraciones del motor con calidad constante; evaluar conocimiento y restricciones con preguntas nuevas; validar Safari/iPhone fisico. No solucionar cada pregunta fallida con un guion especifico.

Las duraciones son las mostradas por la aplicacion, no mediciones aisladas del primer token. No atribuir toda la demora a GPU o CPU sin telemetria adicional. No se contrataron servicios ni se consumio entrenamiento de pago.
