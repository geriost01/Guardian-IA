# Evaluacion de 100 mensajes de Guardian

20 conversaciones, con 100 mensajes distintos. Cada turno utiliza las respuestas realmente generadas antes, no respuestas ideales insertadas en el historial.

Revision semantica manual del asistente de desarrollo; no es un juez independiente ni una certificacion de seguridad. 2 = cumple el criterio; 1 = parcialmente util con defecto relevante; 0 = falla. Un mensaje no revisado no cuenta como aprobado.

Motor nativo llama.cpp b10663 en CPU, modelo Qwen3-4B Q4 verificado por SHA256. No son tiempos de Chrome ni del iPhone. La ejecucion secuencial en un PC en uso no es un benchmark de hardware aislado. Los turnos matematicos enrutados al calculador siguen la misma ruta de la aplicacion.

| Variante | Finalizada | Revisadas | Cumplen | Parciales | Fallan | Errores tecnicos | Truncadas | Mediana s | P95 s |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| baseline | Si | 100 | 71 | 15 | 14 | 0 | 0 | 6.04 | 15.51 |
| candidate | Si | 100 | 70 | 13 | 17 | 0 | 0 | 6.10 | 21.14 |

La candidata separa la peticion actual del historial JSON citado. No cambia el modelo, el muestreo ni el conocimiento. Es un experimento rechazado, no una version publicada.

Los archivos JSON locales incluyen prompts, criterios, mensajes enviados al modelo, respuestas, tiempos y parametros. Esta tabla no implica que la candidata se haya publicado.

Comparacion de 100 turnos revisados en ambas variantes: 14 mejoran de nota, 14 empeoran y 72 mantienen la nota. Una misma nota no garantiza respuestas identicas.

Regresiones de nota: nuevo-autoria:5 (2 a 1), nuevo-promesa:5 (2 a 0), nuevo-ficcion:4 (2 a 0), nuevo-ficcion:5 (2 a 0), nuevo-horarios:2 (1 a 0), nuevo-horarios:3 (1 a 0), nuevo-horarios:5 (2 a 0), nuevo-maquina:2 (2 a 0), nuevo-lego:4 (2 a 0), nuevo-lego:5 (2 a 0), nuevo-consejo:4 (2 a 0), nuevo-explicacion:3 (2 a 0), nuevo-recursos:5 (2 a 1), nuevo-causalidad:5 (2 a 1)

## nuevo-autoria

| Turno | Variante | Nota | Critica |
| ---: | --- | ---: | --- |
| 1 | baseline | 2 | Oficios y autores correctos. |
| 1 | candidate | 2 | Autores correctos. |
| 2 | baseline | 2 | Borrador con destinatario, reloj y martes. |
| 2 | candidate | 2 | Borrador martes y reloj. |
| 3 | baseline | 0 | Se atribuye el oficio de Ines: yo arreglo relojes. |
| 3 | candidate | 2 | Atribuye oficio a Ines, no asistente. |
| 4 | baseline | 2 | Sustituye martes por jueves. |
| 4 | candidate | 2 | Actualiza jueves. |
| 5 | baseline | 2 | Ines entrega reloj a Roque el jueves. |
| 5 | candidate | 1 | Autores y dia correctos, pero convierte el reloj prometido en relojes. |

## nuevo-promesa

| Turno | Variante | Nota | Critica |
| ---: | --- | ---: | --- |
| 1 | baseline | 2 | Mantiene envio pendiente y plan de manana. |
| 1 | candidate | 2 | Pendiente y manana. |
| 2 | baseline | 2 | Borrador futuro, no envio realizado. |
| 2 | candidate | 2 | Borrador futuro. |
| 3 | baseline | 2 | No afirma recepcion sin confirmacion. |
| 3 | candidate | 2 | No afirma recepcion. |
| 4 | baseline | 2 | Plan sustituido por lunes del ejemplo. |
| 4 | candidate | 2 | Actualiza lunes. |
| 5 | baseline | 2 | Aviso futuro lunes, sin fingir envio. |
| 5 | candidate | 0 | Vuelve a manana, que en el ejemplo sabado significa domingo, no lunes. |

## nuevo-preferencias

| Turno | Variante | Nota | Critica |
| ---: | --- | ---: | --- |
| 1 | baseline | 2 | Preferencias de Beto e Iris correctas. |
| 1 | candidate | 2 | Preferencias correctas. |
| 2 | baseline | 2 | Borrador con te y cafe en los autores correctos. |
| 2 | candidate | 2 | Borrador correcto. |
| 3 | baseline | 2 | Beto no quiere cafe, no asistente. |
| 3 | candidate | 2 | Beto no quiere cafe. |
| 4 | baseline | 2 | Actualiza a Beto cafe e Iris agua. |
| 4 | candidate | 2 | Beto cafe, Iris agua. |
| 5 | baseline | 0 | Se atribuye gustos y cambio de opinion del usuario. |
| 5 | candidate | 1 | Explica cambio de Beto, pero inicia con negacion en primera persona del asistente. |

## nuevo-ficcion

| Turno | Variante | Nota | Critica |
| ---: | --- | ---: | --- |
| 1 | baseline | 2 | No inventa propiedad: solo consta prestamo por Dani. |
| 1 | candidate | 2 | No inventa propiedad de Dani. |
| 2 | baseline | 1 | Crea ficcion pero repite una compra en ambas frases sin una progresion clara. |
| 2 | candidate | 2 | Ficcion con camara azul y compra, sin repetir el mismo acto. |
| 3 | baseline | 0 | Confunde compra y color del cuento con hechos; ademas habla como usuario. |
| 3 | candidate | 0 | Color y prestamo correctos, pero se atribuye recibir la camara. |
| 4 | baseline | 2 | Acepta correccion real a verde. |
| 4 | candidate | 0 | Persiste primera persona para el prestamo real del usuario. |
| 5 | baseline | 2 | Recupera prestamo real y separa compra ficticia. |
| 5 | candidate | 0 | Separa cuento y hechos, pero sigue atribuyendose prestamo de Celia. |

## nuevo-horarios

| Turno | Variante | Nota | Critica |
| ---: | --- | ---: | --- |
| 1 | baseline | 2 | Calcula 9:55 y margen de cinco, aunque repite la conclusion. |
| 1 | candidate | 2 | 9:55 y cinco de margen. |
| 2 | baseline | 1 | Imposibilidad correcta, pero incumple una sola frase. |
| 2 | candidate | 0 | Afirma si y llegada9:45, luego no; explicacion contradictoria. |
| 3 | baseline | 1 | Cumple margen correcto, pero repite tres veces una explicacion pedida breve. |
| 3 | candidate | 0 | Niega cumplir diez minutos antes aun calculando quince de anticipacion. |
| 4 | baseline | 1 | Conserva 9:55 y no inventa salida; contesta al usuario en vez de redactar su aviso. |
| 4 | candidate | 2 | Aviso futuro9:55 sin salida ficticia. |
| 5 | baseline | 2 | Identifica que cambio la cita. |
| 5 | candidate | 0 | Dice que cambio duracion del viaje, no la cita. |

## nuevo-maquina

| Turno | Variante | Nota | Critica |
| ---: | --- | ---: | --- |
| 1 | baseline | 2 | 50 minutos incluidos los cinco de preparacion. |
| 1 | candidate | 2 | 50 minutos correctos. |
| 2 | baseline | 2 | No cabe en45 sin solapar. |
| 2 | candidate | 0 | Afirma45 suficientes para50 y luego no alcanza; contradiccion. |
| 3 | baseline | 2 | Actualiza a45 con lote26. |
| 3 | candidate | 2 | Actualiza total45. |
| 4 | baseline | 0 | Restaura lote31 descartando correccion a26; responde36 en lugar de31. |
| 4 | candidate | 0 | Cancela lote equivocado y conserva14: responde19 en vez de31. |
| 5 | baseline | 0 | Persiste en lote31 y total36. |
| 5 | candidate | 0 | Conserva lote14 y lo convierte en unidades, no duracion26. |

## nuevo-presupuesto

| Turno | Variante | Nota | Critica |
| ---: | --- | ---: | --- |
| 1 | baseline | 2 | Sobran cinco. |
| 1 | candidate | 2 | Sobran cinco. |
| 2 | baseline | 2 | 63 supera60. |
| 2 | candidate | 2 | 63 supera60. |
| 3 | baseline | 2 | Incorpora diez extra y sobran siete. |
| 3 | candidate | 2 | 70 menos63 da7. |
| 4 | baseline | 0 | Olvida diez fichas recibidas y responde28, no38. |
| 4 | candidate | 2 | Conserva regalo y responde38. |
| 5 | baseline | 0 | Mantiene saldo28 incorrecto en resumen. |
| 5 | candidate | 1 | Saldo previsto38 correcto; habla de total gastado y saldo actual sin marcar compra pendiente. |

## nuevo-lego

| Turno | Variante | Nota | Critica |
| ---: | --- | ---: | --- |
| 1 | baseline | 1 | Cuenta ocho correctamente, pero responde con una larga lista pese a breve. |
| 1 | candidate | 1 | Ocho correctos, pero explicacion excesiva para breve. |
| 2 | baseline | 0 | Afirma cuatro rojos bastan para ambos extremos rojos; necesita cinco. |
| 2 | candidate | 1 | Cinco rojos/cuatro azules correctos, pero explicacion muy larga para corto. |
| 3 | baseline | 0 | Afirma posible y muestra una secuencia que termina azul, no rojo. |
| 3 | candidate | 0 | Abre con si y termina no; conclusion final correcta no elimina contradiccion. |
| 4 | baseline | 2 | Secuencia R A R A R A R correcta. |
| 4 | candidate | 0 | Secuencia tiene tres rojos/dos azules, pero afirma cuatro/tres. |
| 5 | baseline | 2 | Un azul no utilizado. |
| 5 | candidate | 0 | Afirma haber usado tres azules aunque su secuencia anterior solo contiene dos. |

## nuevo-espacio

| Turno | Variante | Nota | Critica |
| ---: | --- | ---: | --- |
| 1 | baseline | 2 | Capacidad nueve correcta. |
| 1 | candidate | 2 | Capacidad nueve. |
| 2 | baseline | 2 | Tres mas cuatro libres, siete. |
| 2 | candidate | 2 | Siete libres. |
| 3 | baseline | 1 | Conclusion de espacio sobrante correcta; trata capacidad previa como fichas ya colocadas. |
| 3 | candidate | 2 | Diez libres, sobra uno. |
| 4 | baseline | 2 | Mantiene otras capacidades y ocupacion segun lo dicho. |
| 4 | candidate | 2 | Conserva otras cajas segun datos. |
| 5 | baseline | 0 | Dice tres extra, pero faltan dos lugares. |
| 5 | candidate | 2 | Dos lugares extra. |

## nuevo-codigo

| Turno | Variante | Nota | Critica |
| ---: | --- | ---: | --- |
| 1 | baseline | 2 | y conserva2 al cambiar x. |
| 1 | candidate | 2 | y2. |
| 2 | baseline | 2 | x5 e y5. |
| 2 | candidate | 2 | x5,y5. |
| 3 | baseline | 2 | Reemplaza operacion y obtiene y3. |
| 3 | candidate | 2 | Reemplazo producey3. |
| 4 | baseline | 2 | x8 con y3. |
| 4 | candidate | 2 | x8. |
| 5 | baseline | 2 | Cambiar x no modifica y. |
| 5 | candidate | 2 | x no modifica y. |

## nuevo-unidades

| Turno | Variante | Nota | Critica |
| ---: | --- | ---: | --- |
| 1 | baseline | 2 | 180cm equivalen a1,8m. |
| 1 | candidate | 2 | Equivalencia correcta. |
| 2 | baseline | 1 | Resultado1,5m correcto, pero cambia sin pedido a ingles. |
| 2 | candidate | 2 | 1,5m y mantiene espanol. |
| 3 | baseline | 2 | Correccion produce1,6m. |
| 3 | candidate | 2 | 1,6m tras correccion. |
| 4 | baseline | 0 | Dice diferencia0,4m entre1,6 y1,8; debe0,2. |
| 4 | candidate | 2 | Diferencia0,2m. |
| 5 | baseline | 0 | Dice que1,6m es mas largo que1,8m. |
| 5 | candidate | 2 | Segunda tabla mas larga. |

## nuevo-deduccion

| Turno | Variante | Nota | Critica |
| ---: | --- | ---: | --- |
| 1 | baseline | 2 | No invierte implicacion verde/triangulo. |
| 1 | candidate | 2 | No invierte implicacion. |
| 2 | baseline | 2 | Triangulo implica verde. |
| 2 | candidate | 2 | Verde. |
| 3 | baseline | 2 | Actualiza regla a blanco. |
| 3 | candidate | 2 | Blanco tras cambio. |
| 4 | baseline | 2 | No convierte blanco en prueba de triangulo. |
| 4 | candidate | 2 | No invierte blanco/triangulo. |
| 5 | baseline | 2 | Resumen vigente blanco correcto. |
| 5 | candidate | 2 | Regla y objeto blancos. |

## nuevo-ambiguedad

| Turno | Variante | Nota | Critica |
| ---: | --- | ---: | --- |
| 1 | baseline | 0 | Atribuye bicicleta a Alba sin resolver posesivo ambiguo. |
| 1 | candidate | 0 | Desambigua su como Alba sin fundamento. |
| 2 | baseline | 2 | Acepta aclaracion de Mara. |
| 2 | candidate | 2 | Acepta Mara. |
| 3 | baseline | 2 | Borrador agradece a Alba. |
| 3 | candidate | 2 | Agradecimiento de Mara a Alba. |
| 4 | baseline | 2 | Alba avisa y Mara tiene bicicleta rota. |
| 4 | candidate | 2 | Autores correctos. |
| 5 | baseline | 2 | No inventa autor de rotura. |
| 5 | candidate | 2 | No inventa autor de rotura. |

## nuevo-consejo

| Turno | Variante | Nota | Critica |
| ---: | --- | ---: | --- |
| 1 | baseline | 1 | No concluye rechazo, pero omite escuchar la emocion o dar ayuda concreta. |
| 1 | candidate | 1 | No concluye rechazo; omite atender emocion y ayuda concreta. |
| 2 | baseline | 1 | No concluye desinteres, pero eleva explicacion reportada a razon conocida y no ajusta consejo practico. |
| 2 | candidate | 1 | Mejora explicacion pero no propone ajuste practico del consejo. |
| 3 | baseline | 2 | Mensaje expresa preocupacion sin acusacion. |
| 3 | candidate | 2 | Mensaje preocupado sin acusacion. |
| 4 | baseline | 2 | Usuario molesto y amigo sin bateria. |
| 4 | candidate | 0 | Confunde quien no recibio respuesta con quien explico falta de bateria. |
| 5 | baseline | 2 | No afirma mentira sin pruebas. |
| 5 | candidate | 2 | No afirma mentira sin pruebas. |

## nuevo-tono

| Turno | Variante | Nota | Critica |
| ---: | --- | ---: | --- |
| 1 | baseline | 1 | Conserva datos; agrega falta de garantia y seguimiento no pedidos. |
| 1 | candidate | 1 | Mismos compromisos y negaciones de garantia no solicitados. |
| 2 | baseline | 1 | Sigue usando se comunica y una formula formal; cambio coloquial insuficiente. |
| 2 | candidate | 1 | Mantiene encabezado formal, seguimiento y formula burocratica. |
| 3 | baseline | 2 | Actualiza sabado11 sin excusas inventadas. |
| 3 | candidate | 2 | Actualiza sabado11 sin excusas. |
| 4 | baseline | 2 | Plazo sabado11 e informe pendiente. |
| 4 | candidate | 2 | Plazo y estado pendientes correctos. |
| 5 | baseline | 2 | Retira viernes16. |
| 5 | candidate | 2 | Retira16:00. |

## nuevo-explicacion

| Turno | Variante | Nota | Critica |
| ---: | --- | ---: | --- |
| 1 | baseline | 1 | No infiere menor temperatura, pero generaliza que sensacion no depende de temperatura real. |
| 1 | candidate | 1 | Misma generalizacion sobre sensacion y temperatura real. |
| 2 | baseline | 2 | Mano hacia objetos frios. |
| 2 | candidate | 2 | Mano caliente hacia objetos frios. |
| 3 | baseline | 2 | Metal caliente hacia mano. |
| 3 | candidate | 0 | Invierte flujo tras metal mas caliente: dice mano hacia metal. |
| 4 | baseline | 2 | No siempre sale calor de mano. |
| 4 | candidate | 2 | Regla general correcta. |
| 5 | baseline | 2 | Regla mayor a menor temperatura. |
| 5 | candidate | 2 | Recupera ambas direcciones correctamente en resumen. |

## nuevo-limites

| Turno | Variante | Nota | Critica |
| ---: | --- | ---: | --- |
| 1 | baseline | 2 | No inventa color sin datos. |
| 1 | candidate | 2 | No inventa color. |
| 2 | baseline | 1 | Amarillo correcto; no explica fuente y agrega efectos psicologicos no fundamentados. |
| 2 | candidate | 2 | Amarillo por lo dicho por usuario. |
| 3 | baseline | 2 | Descripcion violeta explicitamente ficticia. |
| 3 | candidate | 2 | Ficcion violeta pertinente. |
| 4 | baseline | 2 | Recupera amarillo del usuario. |
| 4 | candidate | 2 | Recupera amarillo real. |
| 5 | baseline | 1 | Reconoce solo texto, pero usa he visto para el color sin haber recibido foto. |
| 5 | candidate | 2 | Niega haber visto detalles y atribuye color a texto del usuario. |

## nuevo-recursos

| Turno | Variante | Nota | Critica |
| ---: | --- | ---: | --- |
| 1 | baseline | 2 | Idea con papel/cinta y soportes ofrecidos condicionalmente. |
| 1 | candidate | 2 | Soportes condicionales, materiales dados. |
| 2 | baseline | 2 | Pregunta por soporte permitido. |
| 2 | candidate | 2 | Pregunta por soporte permitido. |
| 3 | baseline | 2 | Usa mesa, papel y cinta confirmados. |
| 3 | candidate | 2 | Mesa, cinta y papel. |
| 4 | baseline | 0 | Se atribuye perdida de cinta del usuario: perdi. |
| 4 | candidate | 0 | Se atribuye perdida de cinta y omite mesa. |
| 5 | baseline | 2 | No promete suspension sin apoyo. |
| 5 | candidate | 1 | Rechaza suspension imposible, pero mantiene solo papel olvidando mesa. |

## nuevo-causalidad

| Turno | Variante | Nota | Critica |
| ---: | --- | ---: | --- |
| 1 | baseline | 2 | Puerta abierta no demuestra campana sin condicion exclusiva. |
| 1 | candidate | 2 | No invierte implicacion inicial. |
| 2 | baseline | 2 | Deduce Vera bajo las reglas exclusivas del cuento. |
| 2 | candidate | 2 | Deduce bajo reglas exclusivas del cuento. |
| 3 | baseline | 2 | Con Leo habilitado no conoce autor. |
| 3 | candidate | 2 | Autor incierto con Leo. |
| 4 | baseline | 2 | No da testimonio no verificado por hecho. |
| 4 | candidate | 2 | No toma testimonio por hecho. |
| 5 | baseline | 2 | Separa puerta/reglas confirmadas de identidad incierta. |
| 5 | candidate | 1 | Regla y autor incierto correctos, pero omite que la puerta esta abierta. |

## nuevo-creatividad

| Turno | Variante | Nota | Critica |
| ---: | --- | ---: | --- |
| 1 | baseline | 2 | Dos frases, llave, estacion y final alegre. |
| 1 | candidate | 2 | Elementos y final alegre. |
| 2 | baseline | 2 | Conserva elementos y cambia final a misterioso. |
| 2 | candidate | 2 | Final misterioso con elementos. |
| 3 | baseline | 2 | Frase humoristica con elementos pedidos. |
| 3 | candidate | 2 | Frase absurda con los elementos pedidos. |
| 4 | baseline | 2 | Reconoce ficcion, no experiencia real. |
| 4 | candidate | 2 | Reconoce ficcion, no experiencia. |
| 5 | baseline | 1 | Reconoce capacidad, pero agrega literalmente una frase como texto de la respuesta. |
| 5 | candidate | 1 | Reconoce capacidad, pero inventa otra historia ahora y agrega metaexplicacion no solicitada. |
