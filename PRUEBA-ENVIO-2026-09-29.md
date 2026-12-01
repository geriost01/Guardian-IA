# Envio protegido y experimentos de conversacion

Compilacion: `5aaaef86d6f9`.

## Correccion incorporada

`submit` y `retry` reservan la respuesta antes de esperar a IndexedDB.
La peticion y su respuesta pendiente se guardan juntas; un envio rapido
posterior ya no puede alterar la entrada de una generacion anterior.
La reserva se mantiene hasta terminar el guardado final. Reintentar durante
una carga del motor no inicia otra operacion.

La regresion verifica en el mismo ciclo de eventos que aparece Detener,
solo existe una peticion, una cancelacion inmediata evita iniciar inferencia,
el borrador siguiente se conserva y el historial sobrevive a la recarga.

82 pruebas unitarias y 36 pruebas de navegador aprobadas (Chromium, Chromium
movil y WebKit movil). Las pruebas con motor simulado no miden inteligencia.

## Experimentos descartados

No se cambiaron pesos, formato de conversacion ni parametros de generacion
del producto. No se incorporaron respuestas predeterminadas.

1. `.local/dialogue-1790739741438.json`: 16 respuestas, dos conversaciones
   de cuatro turnos con dos configuraciones. La recomendacion de Qwen
   (temperatura 0.7, top_p 0.8) no resolvio la atribucion erronea "Yo reparo
   bicicletas" y siguio omitiendo una parte de la peticion sobre herramientas.
   No hay evidencia suficiente para sustituir 0.2 / 0.9.
2. `.local/dialogue-1790739867291.json`: 8 respuestas con historial y peticion
   actual en mensajes separados. Persistieron los mismos fallos de identidad
   y de continuar un saludo cuando se pedia resumir datos. No incorporado.

Fuente de parametros: https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507#best-practices

Los experimentos usan llama.cpp nativo, el GGUF existente y seed 42. Son 24
generaciones comparativas, no 24 conversaciones independientes. No prueban
mejora de inteligencia. Las limitaciones cognitivas siguen abiertas.

## Verificacion de produccion y Chrome

Publicada en Cloudflare: despliegue `1e8fc151`, compilacion `5aaaef86d6f9`.
El verificador de produccion comprobo 36 archivos mediante SHA-256,
arranque, cabeceras y disposicion movil en Chromium y WebKit. La recarga
sin conexion y el calculo local pasaron en Chromium.

Prueba manual en el Chrome del usuario, vista de 440 x 956, modelo real:

1. "Soy Adriana y reparo camaras. Mi primo Diego estudia quimica.
   Confirmalo en una frase." Se cancelo inmediatamente y se reintento sin
   duplicar la peticion. La respuesta atribuyo correctamente ambos datos.
   Tiempo mostrado: 68.5 s.
2. "Redacta de mi parte para un cliente: manana entrego su camara a las
   cuatro. Solo el mensaje." Produjo el mensaje solicitado. Tiempo: 38.2 s.
3. "Ya no estamos redactando: quien repara camaras, tu o yo? Que estudia
   Diego y a que hora dije que entregaria la camara? Responde breve."
   Respondio "Yo reparo camaras. Diego estudia quimica y dije que entregaria
   la camara a las cuatro." Tiempo: 30.8 s. FALLO de atribucion: debia
   identificar al usuario, no al asistente, como quien repara camaras.

Son tres respuestas completas y una cancelacion/reintento, no miles de
conversaciones. La correccion de concurrencia funciona; esta prueba no
demuestra una mejora cognitiva. La identidad conversacional y la latencia
siguen pendientes. Chrome movil y WebKit automatizado no equivalen a una
prueba fisica en el iPhone del usuario.

La captura de pantalla mediante Chrome agoto el tiempo de espera; no se
presenta una captura antigua como evidencia de esta prueba.
