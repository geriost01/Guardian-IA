# Recuperacion del motor local

## Cambio

El codigo de wllama 3.6.1 comprueba AbortSignal entre operaciones get_result. Si una operacion no devuelve control, esa comprobacion no basta para atender el boton de detener. Esta inspeccion identifica una vulnerabilidad de cancelacion, no demuestra por si sola la causa de los bloqueos observados en Chrome.

Se incorpora completeWithGuard al camino compartido por chat y voz:

- Cancelacion cooperativa con 1.5 segundos de margen. Si no termina, se llama al exit publico de wllama, que termina su worker.
- Limite de cinco minutos sin primer texto y noventa segundos sin nuevo contenido. Los fragmentos vacios no prolongan la espera.
- Se ignoran fragmentos tardios despues de detener la respuesta.
- Un reinicio descarga el motor de RAM, sin eliminar los pesos guardados ni el historial. La siguiente peticion conversacional solicita activar el mismo modelo desde almacenamiento.
- No se cambian pesos, muestreo, respuestas ni el prompt en esta iteracion.

## Verificacion

Compilacion local: 9e467add452e. 64 pruebas unitarias aprobadas, incluyendo dobles de un worker bloqueado, cancelacion cooperativa, llegada tardia de texto, espera inicial y entre tokens, y reactivacion del motor en el siguiente turno.

Los dobles de prueba verifican control y estado, no inteligencia ni velocidad del modelo. La reactivacion de la prueba de integracion sustituye la carga de pesos por un doble. No afirmar que esta prueba equivale a cargar 2.5 GB en un iPhone.

## Limites

El temporizador necesita que el navegador ejecute JavaScript: no evita la suspension de iOS ni rescata una pagina cuyo hilo principal esta totalmente congelado. Una pregunta muy lenta puede alcanzar el limite sin que exista un bloqueo. Tras una parada forzada, cargar otra vez el modelo tiene coste de tiempo y RAM, pero no requiere descargarlo.

No se ha desplegado esta compilacion ni demostrado una mejora de inteligencia. Siguen pendientes las pruebas reales de recuperacion con pesos, el fallo de autoria de la conversacion y una comparacion controlada del prompt experimental previo.
