# Guardian en iPhone: instalacion y comprobacion

1. Con Wi-Fi, abre Safari y entra a https://rough-resonance-17b6.yilberel.workers.dev/.
2. Si aparece Actualizar, pulsalo y espera a que vuelva a abrirse la aplicacion. No borres los datos del sitio: contienen tus conversaciones.
3. En Compartir, elige Anadir a pantalla de inicio. Abre Guardian desde ese icono y haz las descargas en esa misma instalacion.
4. En Descargas, pulsa Preparar sin conexion para el unico modelo Guardian (aproximadamente 2.50 GB). Manten la aplicacion abierta hasta que diga Activo y termine de preparar la voz. Necesita almacenamiento del telefono, no espacio de iCloud.
5. La voz se prepara despues del modelo. Si falla esa parte, reintentala con Dictado y llamada. Ese componente solo convierte voz a texto; el modelo de conversacion es el mismo que en el chat. Permite el microfono cuando lo solicite.
6. Los siete modulos de referencia vienen incorporados y se guardan automaticamente con la aplicacion. No tienes que instalarlos uno por uno.
7. Espera el indicador de disponibilidad offline. Haz una conversacion breve con conexion y comprueba que la respuesta indique Guardian, no Biblioteca local.
8. Activa modo avion y apaga Wi-Fi. Cierra y vuelve a abrir la aplicacion. Dale un dato inventado, corrigelo en el siguiente mensaje y pide que lo recuerde. Comprueba tambien una llamada.

Las conversaciones se guardan localmente. Exporta las importantes desde Preferencias. iOS puede liberar almacenamiento del sitio; una descarga anterior no garantiza que siga disponible indefinidamente.

Si aparece un error de espacio, revisa Ajustes > General > Almacenamiento del iPhone, no la pantalla de iCloud. En Guardian, Descargas muestra la cuota estimada del sitio. Si aparece Liberar modelos anteriores, esa opcion elimina solamente descargas de modelos reemplazados. El boton Diagnostico de almacenamiento descarga un JSON que puedes adjuntar para revisar el problema; no contiene conversaciones. No borres todos los datos de Safari.

Para hablar, toca Hablar y termina la grabacion para enviar el turno. La respuesta hablada necesita una voz espanola local de iOS. Si no existe una compatible, se conserva el texto; no se usa una voz remota como sustituto oculto.

La lectura de fotos extrae texto mediante OCR, no interpreta cualquier imagen. El modelo puede equivocarse y no conoce noticias o cambios posteriores a su entrenamiento. Verifica informacion importante.

La ejecucion del modelo de 4B aun requiere comprobacion en tu iPhone fisico. Las pruebas en un computador no certifican su memoria, velocidad ni estabilidad en iOS. No uses una direccion HTTP de la red local para instalar la PWA: Safari necesita un contexto seguro HTTPS para estas funciones.
