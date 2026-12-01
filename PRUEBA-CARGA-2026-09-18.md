# Carga y conversacion real en Chrome

## Version publicada

54e766725763, compilada 2026-09-18T19:51:10.327Z y publicada en el servicio existente de Cloudflare. Verificacion publica repetida el 19 de septiembre UTC: release.json coincide. La comprobacion posterior al despliegue comparo 36 archivos SHA-256 y aprobo arranque, cabeceras y vista movil Chromium/WebKit, recarga offline y calculos en Chromium.

67 pruebas unitarias y 6 pruebas funcionales moviles aprobadas antes de publicar. No son pruebas de inteligencia.

## Bloqueo encontrado y cambio

Chrome mostraba Preparando modelo indefinidamente. La consola registro TypeError: p.replace is not a function dentro de onRecvMsg del motor. Su manejador signal.abort usa message.replace sin validar que el mensaje sea una cadena; esto puede impedir rechazar la carga pendiente. No demuestra por si solo cual fue el error original del worker.

Se implemento un limite de 90 segundos para cargar por GPU y 180 por CPU, con cierre del runtime fallido y un runtime nuevo para el intento CPU, reutilizando el mismo Blob. El acceso al Blob tiene limite de 90 segundos y la consulta de adaptador GPU de cinco. No hay descarga adicional de pesos. Si falla la activacion, el estado pasa a error y permite reintentar. Se oculta el anuncio Descargar cuando el modelo ya esta instalado o cargando.

Es una proteccion externa frente al fallo, no una reparacion del manejador interno de wllama. Tampoco garantiza tiempos cuando el navegador suspende JavaScript.

En Chrome se observo la activacion del modelo instalado y la recuperacion de controles despues de detener una respuesta sin texto. Un reintento con el escenario largo de Lucia quedo sin resultado observado al interrumpirse la sesion; no se cuenta como aprobado.

## Prueba nueva, 19 de septiembre UTC

Chrome del usuario en Windows, AMD Ryzen 5 5500. Vista estrecha observada, no iPhone fisico. El historial de pruebas de la sesion anterior ya no aparecia en la pestaña actual; se creo una conversacion nueva sin alterar el historial restante.

1. Peticion: Soy Lucia, reparo radios y mi amigo Tomas hace pan. Quien repara radios? Responde en una frase.
   Respuesta: Tu, Lucia, reparas radios.
   Tiempo mostrado: 111.0 s. Identidad correcta, latencia inaceptable para una conversacion fluida.
2. Peticion: Redacta de mi parte un mensaje a Tomas: llevo mi radio a la feria el domingo. Solo el mensaje.
   Respuesta: Hoy llevo mi radio a la feria el domingo. Te parece si lo traigo y lo probamos?
   Tiempo mostrado: 25.7 s. Anade Hoy y una propuesta no solicitada; no se considera cumplimiento estricto.

Transcripciones anteriores en ASCII sin tildes ni signos iniciales; contenido conservado. No se ha cambiado el prompt ni se han programado respuestas para estos ejemplos.

3. Tras desactivar la red de esta pestana con Network.emulateNetworkConditions, se pregunto: Ya no redactes. Quien repara radios, tu o yo? Que hace Tomas y que dia es la feria? Una frase.
   Respuesta: Tu reparas radios, Tomas hace pan y la feria es el domingo.
   Tiempo: 25.1 s. Identidad y datos correctos en este caso. El DOM mostraba Sin conexion.
4. Peticion: Cambiemos: si dejo un ventilador encendido en un cuarto vacio y cerrado, baja la temperatura del aire? Explicalo en dos frases sencillas.
   Respuesta: No, dejar un ventilador encendido en un cuarto vacio y cerrado no baja la temperatura del aire. El ventilador mueve el aire, pero no lo enfria; para enfriar el cuarto se necesita calor externo o una fuente de refrigeracion.
   Tiempo: 49.6 s. Primera afirmacion correcta, pero aportar calor externo no enfria el cuarto: fallo de exactitud en la explicacion. Sigue siendo modo offline de la pestana, no prueba fisica de iPhone.

Estos resultados no autorizan declarar una version definitiva ni una mejora general de inteligencia. La latencia y la exactitud siguen fuera del objetivo; agregar referencias o instrucciones sin evaluacion no demuestra que desaparezcan esos fallos.

5. Peticion: Anadir calor externo enfria un cuarto? Revisa esa parte de tu explicacion y corrigela en una frase.
   Respuesta: No, anadir calor externo no enfria un cuarto; en realidad, hace que el cuarto se caliente mas.
   Tiempo: 28.8 s. Corrige el error al ser senalado; no elimina el fallo inicial. Turno completado con emulacion offline, como los turnos 3 y 4.

Al finalizar se restauro la red de la pestana y se dejo la conversacion visible. No se borraron conversaciones ni pesos. No se completo una prueba de llamada ni una prueba de suspension en iPhone. No se conoce el resultado del reintento anterior a la interrupcion; estos cinco turnos son otra prueba independiente.
