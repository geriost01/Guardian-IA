# Guardian offline v2

La aplicacion nueva vive en `src/`. `dist/` es la carpeta que se publica en Cloudflare. Los archivos originales de la raiz se conservan como referencia; no deben subirse sobre la version nueva.

## Desarrollo

Requiere Node.js y pnpm. Ejecutar `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm test` y `pnpm test:browser`. Para abrirla localmente: `pnpm start`, http://localhost:4173. Playwright requiere instalar sus navegadores con `pnpm exec playwright install chromium webkit`.

## Publicacion

Ejecutar el build y cargar el contenido de `dist/` como archivos estaticos del Worker existente. `index.html` debe quedar en la raiz. Incluir `_headers`, el service worker, todos los assets y todos los runtimes. No publicar `.local/`, `node_modules/` ni la carpeta completa del proyecto. `release.json` identifica la compilacion.

Produccion: https://rough-resonance-17b6.yilberel.workers.dev/

Verificacion posterior al despliegue: `node scripts/check-production.mjs`. Compara todos los archivos publicos con SHA-256 local, comprueba cabeceras de seguridad y arranque en Chromium/WebKit, y recarga offline en Chromium. El service worker normaliza las redirecciones del hosting antes de guardar la pagina.

Al actualizar desde la version antigua, cerrar todas sus pestanas y abrirla de nuevo con conexion para que se active el nuevo service worker. En la nueva interfaz se puede aceptar el aviso de actualizacion. No borrar los datos del sitio: las conversaciones antiguas se importan y se identifican como historial anterior.

## Uso sin internet

Abrir la web con conexion HTTPS en Safari y esperar a que quede disponible offline. En Descargas, Preparar sin conexion instala el unico modelo Guardian, Qwen3-4B-Instruct-2507 Q4_K_M (2.50 GB), y despues la voz si falta. Mantener Safari abierto durante la preparacion y probar una conversacion antes de activar modo avion. Whisper transcribe audio, no es un segundo modelo de conversacion. Los siete modulos de referencia ya estan integrados en la biblioteca que se guarda automaticamente con la aplicacion. Una actualizacion desde los modelos anteriores requiere descargar el nuevo; no borra conversaciones.

El modelo ocupa almacenamiento fisico del telefono administrado por el navegador, no la cuota gratuita de iCloud. La cuota que informa StorageManager es estimada y no mide el espacio libre total del telefono; no se usa como veto previo a la escritura. Las escrituras reales siguen sujetas a los limites del navegador y del sistema. Los intentos incompletos se limpian al fallar o antes de reemplazarlos. El fallback IndexedDB usa bloques ArrayBuffer de hasta aproximadamente 8 MB y puede leer bloques Blob antiguos. La consulta de tamano no reconstruye todo el modelo en memoria.

Descargas incluye diagnostico exportable sin conversaciones y limpieza limitada a los dos modelos retirados. No se borran chats, adjuntos ni el modelo actual. Si se cancela la preparacion o se cierra Safari, los bloques confirmados se conservan y la descarga se reanuda por rangos cuando el servidor los admite. El bloque en curso puede tener que descargarse otra vez. No se inicia una descarga de gigabytes solo por visitar la pagina, para evitar consumir datos moviles sin una accion explicita.

Los modelos y modulos quedan en el almacenamiento del navegador. Borrar los datos del sitio elimina esas descargas y las conversaciones. iOS puede liberar almacenamiento bajo presion; la aplicacion comprueba disponibilidad, pero no puede impedir todas las eliminaciones del sistema. Exportar conversaciones importantes.

La inferencia y la transcripcion se ejecutan en el dispositivo, sin enviar conversaciones a una API. La descarga inicial de modelos usa Hugging Face. La lectura de fotos es OCR local, no interpretacion visual general. La voz hablada utiliza una voz local del sistema cuando existe una compatible.

## Limites y verificacion

El modelo local no equivale a un modelo avanzado alojado en servidores. Puede equivocarse, y la velocidad depende de memoria, CPU/GPU y temperatura. No tiene informacion actualizada por internet ni conocimiento universal. El modelo de 4B conserva datos y correcciones en pruebas acotadas, pero tambien da informacion tecnica incorrecta. No usarlo como unica fuente para decisiones importantes.

La comparacion y sus fallos estan documentados en `EVALUACION-CONVERSACION.md`. Se selecciono Qwen3-4B-Instruct-2507 Q4_K_M; Qwen3.5-4B no demostro una ventaja suficiente y no se publica. La carga comprueba si WebGPU proporciona un adaptador antes de intentar aceleracion y conserva ejecucion CPU del mismo modelo. Usa contexto de 8192 tokens y cache KV cuantizada para reducir memoria.

Los calculos reconocidos se ejecutan en un worker local con mathjs y nerdamer: aritmetica, unidades, matrices, derivadas y ciertos sistemas y polinomios. No son guiones de respuestas. La entrada esta limitada y validada; los problemas fuera de ese alcance pasan al modelo y no tienen garantia de exactitud. Chat y llamada comparten este motor.

Las pruebas de interfaz, documentos y calculo pasan en Chromium y WebKit de escritorio con viewport movil. La activacion y una respuesta del modelo completo tambien se probaron en WebKit mediante un archivo local y los fragmentos virtuales del motor compatible. Esa prueba evita la cuota de almacenamiento del navegador: no demuestra que se pueda descargar e instalar el modelo en un iPhone. Ninguna de estas pruebas sustituye un iPhone fisico; comprobar en el dispositivo objetivo instalacion, memoria, microfono y modo avion.
