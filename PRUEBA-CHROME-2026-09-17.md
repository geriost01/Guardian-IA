# Conversacion real en Chrome, 17 de septiembre de 2026

## Entorno y alcance

- Produccion: https://rough-resonance-17b6.yilberel.workers.dev/
- Release comprobada antes de la prueba: 03f8fa253e41.
- Chrome de Windows, perfil existente con modelo instalado. Tamano movil 430 x 932; no es un iPhone fisico.
- La conexion no se desactivo en esta conversacion. No acredita funcionamiento offline en iOS.
- Un chat, seis peticiones; cuatro respuestas completas observadas. No son miles de conversaciones.
- Los primeros cuatro turnos se conservaron entre sesiones del navegador. Los ultimos dos se probaron despues de recuperar la conexion de control.

## Transcripcion

1. Usuario: Prueba: soy Inés y arreglo lámparas. Mi hermano Darío estudia cocina. Tengo 180 pesos para un taller el sábado. Confirma los datos en una frase.

   Respuesta: Tienes 180 pesos para un taller el sábado, eres Inés y arreglas lámparas, y tu hermano Darío estudia cocina.

   Tiempo mostrado: 122.6 s. Datos y formato correctos; latencia alta.

2. Usuario: Corrijo: el presupuesto es 125 pesos y el taller será el lunes. Redacta de mi parte un mensaje a Darío con el presupuesto y el día nuevos; no inventes motivos. Solo el mensaje.

   Respuesta: Darío, el presupuesto para el taller es de 125 pesos y será el lunes.

   Tiempo mostrado: 33.4 s. Correccion y redaccion correctas.

3. Usuario: Ya no redactes. ¿Quién arregla lámparas, tú o yo? ¿Cómo me llamo, qué estudia mi hermano y cuánto puedo gastar ahora? Responde corto.

   Respuesta: Yo arreglo lámparas, me llamo Inés, mi hermano Darío estudia cocina y puedo gastar 125 pesos.

   Tiempo mostrado: 36.4 s. FALLA: el asistente se atribuye la identidad del usuario. Conserva los datos y el presupuesto, pero no la perspectiva solicitada.

4. Usuario: Te confundiste: Inés soy yo; tú eres Guardián. No escribas en mi nombre. Dime quién arregla lámparas y qué día es mi taller. Una frase.

   Respuesta: Tú arreglas lámparas y tu taller es el lunes.

   Tiempo mostrado: 28.6 s. Recupera perspectiva y dia tras correccion explicita.

5. Usuario: Cambio de tema: si dejo un ventilador encendido en una habitación cerrada y vacía, ¿enfría el aire? Explica por qué, en dos frases.

   No se observo texto de respuesta durante varios minutos. El control de detener no produjo un cambio visible; una captura de pantalla tambien agoto su espera. Se recargo la pagina. Pregunta y respuestas anteriores persistieron, pero no quedo respuesta ni boton de reintento. No se conoce la causa del bloqueo; no se atribuye a GPU, memoria o modelo sin mas pruebas.

6. Usuario: Volvamos al taller: ¿cómo me llamo, cuánto puedo gastar y qué día será? No redactes en mi nombre. Una frase.

   Enviado tras la recarga y tras ver el modelo activo. Tampoco se observo texto durante la ventana de prueba. Se recargo para no dejar una generacion pendiente. No se puede evaluar la exactitud de una respuesta inexistente.

## Correccion local derivada

Se guarda un marcador de respuesta en curso antes de comenzar y capturas del texto generado, limitadas a una cada 1.5 segundos cuando llegan fragmentos. Las escrituras se ordenan antes del guardado final. Al volver a abrir, las respuestas pendientes se marcan interrumpidas, conservan su texto y permiten reintentar. Una pregunta final sin respuesta tambien obtiene un control de reintento. El contexto distingue texto parcial de respuesta completa.

Esto no mantiene la inferencia funcionando mientras Safari esta suspendido, no garantiza guardar el ultimo fragmento antes de un cierre brusco y no arregla la causa del bloqueo. Tampoco aumenta el conocimiento del modelo.

Verificacion local: 56 pruebas unitarias y 6 pruebas funcionales aprobadas en Chromium movil y WebKit movil. La prueba de recuperacion de navegador usa registros controlados en IndexedDB y calculo local para comprobar el reintento: NO es una evaluacion de inteligencia del LLM. Compilacion local a222fc0a3428.

Sin despliegue en esta sesion: la copia de trabajo incluye cambios de prompt experimentales anteriores sin superioridad demostrada. Produccion permanece separada. No hubo cargos, entrenamiento ni sustitucion de pesos. Chrome queda con el historial de prueba y sin el ajuste temporal de viewport.

## Criterio de cierre

No aprobar como version definitiva: persisten un fallo demostrado de autoria y dos peticiones sin respuesta observable. Las pruebas funcionales de recuperacion no acreditan que estos fallos del motor esten resueltos.
