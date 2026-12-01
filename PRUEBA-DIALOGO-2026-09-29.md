# Conversacion, cancelacion y escritura progresiva

Version publicada: `119ba5ae7cf0`. Cloudflare: `07472af7`.

## Cambios

- Historial citado con autores y orden, incluyendo la peticion actual en el
  mismo registro. Desde el tercer turno conserva un prefijo mayor para la
  cache. La primera pregunta no cambia y se conserva el limite de entrada.
- Detener sigue disponible durante recuperaciones. La cancelacion llega a la
  carga CPU/GPU y evita otra carga automatica despues de cancelar. La identidad
  del modelo instalado se conserva para reintentar sin descargarlo otra vez.
- Cada fragmento actualiza solo la respuesta pendiente, no todo el historial.
  Se conserva el saneamiento de HTML y enlaces, y el desplazamiento del usuario.
- Se muestra el avance de lectura de contexto cuando el motor lo comunica.
  Los latidos sin texto ya no provocan renders ni guardados de texto vacio.

No se cambiaron pesos, conocimiento ni tamano del modelo. No se incorporaron
respuestas de los casos de prueba al producto.

## Verificacion tecnica

- 82 pruebas unitarias aprobadas.
- 33 pruebas Playwright aprobadas: Chromium, Chromium movil, WebKit movil.
- Nuevas regresiones cubren cancelacion durante carga, reactivacion posterior,
  boton Detener habilitado durante recuperacion, historial DOM conservado y
  filtrado de HTML durante streaming.
- Produccion: 36 archivos coinciden con SHA-256 local; recarga offline y calculo
  en Chromium; arranque, cabeceras y disposicion movil en Chromium y WebKit.

## Evaluacion del modelo local

Script reproducible: `scripts/evaluate-dialogue.mjs`. Servidor llama.cpp local,
GGUF existente Qwen3 4B Q4_K_M, CPU, seed 42, maximo 220 tokens por respuesta.
Son comparaciones pequenas con revision humana, no certificacion de calidad.
Las latencias nativas no representan Safari ni Chrome/WASM.

52 generaciones guardadas, con casos repetidos entre alternativas:

- `.local/dialogue-1790562913698.json`: 16, historial anterior frente a roles
  nativos. Los roles nativos ahorran tokens, pero fallaron en el referente
  "segunda caja" y dieron una explicacion logica inconsistente. Descartados.
- `.local/dialogue-1790563069642.json`: 8, registro con prefijo estable. Mejora
  observada en referente, recordatorio y explicacion sobre ropa mojada; sigue
  habiendo una explicacion logica defectuosa. No prueba mejora general.
- `.local/dialogue-1790563295166.json`: 12 de una comparacion interrumpida.
  Incluye una conversacion de cuatro turnos para cada formato, y la segunda
  conversacion solo para el anterior. No tratar como ejecucion completa.
- `.local/dialogue-1790563598887.json`: 8, instruccion experimental mas fuerte
  sobre primera/segunda persona. Corrige un caso de identidad, pero degrada
  redaccion y explicacion fisica. No se publico esa instruccion.
- `.local/dialogue-1790564887689.json`: 8, dos conversaciones completas con
  el formato publicado, usando sus propias respuestas como historial.

En la conversacion de Bruno, los turnos 3 y 4 reutilizan 349 y 406 tokens,
frente a 322 y 374 con el formato anterior. La entrada total aumenta 9 tokens;
el ahorro neto de procesamiento en esos turnos es 18 y 23 tokens. Esto no es
una garantia de aceleracion global y depende de que el contexto no se recorte
ni cambien las referencias del sistema.

## Fallos no resueltos

Ambos formatos atribuyen al asistente datos del usuario despues de redactar
un mensaje por encargo ("Yo reparo bicicletas"). Ambos pueden seguir redactando
un saludo cuando la peticion nueva pide resumir datos y recuperar restricciones
anteriores. Las instrucciones mas fuertes no solucionaron el conjunto.

Persisten limitaciones de razonamiento, autoria, seguimiento de tarea y
latencia. No es una version definitiva ni equivalente a una IA remota avanzada.
No se realizaron 1000 conversaciones ni pruebas fisicas en el iPhone.

## Chrome real

Al retomar el 29 de septiembre, la pestana anterior mostraba que el modelo
seguia descargado pero no habia podido activarse. Se aplico la actualizacion
disponible, se espero a la carga y el modelo quedo activo sin nueva descarga.
Se verifico cache `guardian-shell-v2-119ba5ae7cf0`. El arranque lento sigue
pendiente; no se midio un tiempo exacto de carga.

Chrome del usuario, viewport 440 x 956, CPU (`missing-shader-f16`), cuatro
turnos nuevos con el modelo real:

1. Hermana Celia, Manizales, arquitectura: confirma los tres datos. 66.393 s;
   primer texto 61.704 s; 258 tokens de entrada procesados, cache 0.
2. Correccion a diseno, misma ciudad: responde "Celia vive en Manizales y
   estudia diseno." 38.611 s; primer texto 35.592 s; procesa 148, cache 227.
3. Cambio a por que se empana un vaso frio: explica correctamente la
   condensacion del vapor del aire en gotas sobre la superficie. 43.110 s;
   primer texto 19.863 s; procesa 76, cache 354.
4. Retomar hermana: "Celia se llama Celia, vive en Manizales y estudia diseno."
   Datos correctos con redaccion redundante. 40.441 s; primer texto 35.597 s;
   procesa 136, cache 409.

Se observo el nuevo indicador "Leyendo contexto" durante la generacion.
Estas cuatro respuestas no certifican coherencia general ni una aceleracion
frente a otras preguntas. Los 52 resultados nativos y estas 4 respuestas de
Chrome se cuentan por separado. No hay 1000 conversaciones.

Tres intentos de captura de pantalla de Chrome agotaron el tiempo de espera,
incluido uno despues de restaurar el tamano normal.
La evidencia de esta prueba proviene del DOM visible y las metricas de la
conversacion guardada en IndexedDB; no se reutilizo una captura antigua.
Se restauro el viewport y se dejo abierta la conversacion para inspeccion.
