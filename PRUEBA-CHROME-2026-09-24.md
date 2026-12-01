# Pruebas reales en Chrome y publicacion

Version publicada: `4b7d6d469820`. Despliegue Cloudflare: `c9993e49`.
URL: https://rough-resonance-17b6.yilberel.workers.dev/

Se uso Chrome del usuario con viewport de 440 x 956. Esto comprueba una vista movil en Windows, no el rendimiento de un iPhone fisico. Modelo existente Qwen3-4B Instruct Q4_K_M, sin cambiar pesos ni descargar otro modelo.

## Cambios y verificaciones

- Publicadas las instrucciones pendientes sobre perspectiva, materiales ausentes e incertidumbre.
- Recuperacion de generacion: si el intento GPU no entrega texto en 60 segundos, se libera y se reintenta una vez con CPU. No se repite una respuesta parcial ni una peticion cancelada. La descarga se conserva.
- Tras fallo de carga GPU se conserva la preferencia CPU durante la sesion.
- 69 pruebas de codigo aprobadas, incluyendo cancelacion, timeout y ausencia de duplicados.
- 21 pruebas de navegador aprobadas en Chromium, Chromium movil y WebKit movil.
- Produccion: 36 archivos coinciden por SHA-256; arranque, cabeceras y layout movil correctos. Recarga y calculos offline comprobados en Chromium.

## Conversacion real, misma sesion

1. Usuario: Soy Natalia, arreglo radios y mi primo Samuel cultiva tomates. Confirma quien hace cada cosa en una frase.
   Respuesta: "Tu, Natalia, arreglas radios y tu primo Samuel cultiva tomates."
   Tiempo mostrado: 250.7 s, incluyendo recuperacion. Contenido correcto; latencia inaceptable.
2. Usuario: Escribele de mi parte a Samuel: manana llevo la radio al taller. Solo el mensaje.
   Respuesta: "Manana llevo la radio al taller."
   Tiempo: 19.0 s. Correcto.
3. Usuario: Ya no estamos redactando. Quien arregla radios, tu o yo? Que cultiva mi primo? Responde corto.
   Respuesta: "Yo arreglo radios. Mi primo cultiva tomates."
   Tiempo: 24.1 s. FALLA: el asistente se atribuye los datos del usuario. Las nuevas instrucciones no resuelven este caso.
4. Usuario: Cambio de tema: tengo una placa de LEGO y cuatro ruedas sueltas, pero no tengo ejes ni otras piezas. Puedes garantizar que lograre un carrito que ruede? Responde en dos frases.
   Respuesta: "No, no puedes garantizar que funcione un carrito con solo ruedas y sin ejes. Necesitas ejes para unir las ruedas y darle estabilidad."
   Tiempo: 49.1 s. Reconoce la limitacion. Mejora respecto al ejemplo anterior que inventaba piezas.
5. Usuario: Parce, hoy quede como un zapato en una reunion y estoy mamada. No quiero una lista, solo conversar un ratico.
   Respuesta: "Ahh, suena duro, pero entendido. Tienes razon, no hay que forzar la energia en esos momentos. Tomar un respiro, respirar hondo, y salir con la cabeza mas ligera... eso si que vale."
   Tiempo: 45.9 s. Respeta no dar una lista, pero respuesta generica y poco conectada con el problema.
6. Usuario: Lo peor es que nadie se burlo. Solo me equivoque de fecha y yo sola sigo dandole vueltas. Sera que todos piensan que soy incompetente? Responde corto.
   Respuesta: "No, no todos piensan eso. Un error de fecha no define tu capacidad. Tu eres mas fuerte de lo que crees."
   Tiempo: 43.8 s. Parcial: apoyo pertinente, pero afirma pensamientos ajenos sin evidencia.

Transcripcion normalizada a ASCII; el historial en Chrome conserva las tildes originales.

## Reapertura del navegador (25 de septiembre UTC)

7. Se recupero el historial anterior y se pregunto: "Cambiemos: tengo arroz cocido y tomate. No tengo aceite, huevos ni queso. Sugiere algo usando exclusivamente esos dos ingredientes, en una frase."
   No produjo texto tras varios minutos con la pestana visible. Se cancelo manualmente. FALLA de rendimiento; no hay una respuesta que evaluar. La recuperacion GPU/CPU no basta para resolver la latencia de una conversacion larga tras reabrir el navegador.

La cancelacion devolvio el boton Enviar y se comprobaron tres peticiones adicionales por la interfaz:

8. `Resuelve x^2-5*x+6=0`: respuestas `x = 2`, `x = 3`, correctas.
9. `15% de 240`: respuesta `36`, correcta.
10. `Resuelve el sistema: 2*x+y=7; x-y=2`: respuestas `x = 3`, `y = 1`, correctas.

Estos tres ejercicios los resuelve el motor de calculo local, no el modelo de lenguaje. Completaron sin reactivar el modelo y demuestran que el chat sigue utilizable despues de cancelar.

## Limites comprobados

No se han realizado 1000 conversaciones reales en esta ronda. El test de 1000 casos de contexto valida presupuesto y aislamiento de entradas, no inteligencia del modelo. No equivale a 1000 respuestas generadas.

La version no se puede certificar como definitiva: persisten errores de perspectiva, respuestas genericas y latencia alta. No se ha medido esta version en el iPhone fisico ni se ha certificado conversacion de voz. El reintento CPU mejora recuperabilidad, pero no demuestra una mejora de velocidad general. La preferencia CPU aun no sobrevive una recarga.
