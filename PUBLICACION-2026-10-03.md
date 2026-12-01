# Publicacion de Guardian

Fecha del cliente: 2026-10-03, America/Bogota.

## Version publicada

- URL: https://rough-resonance-17b6.yilberel.workers.dev/
- Aplicacion: `eb76bac14dab`, sustituye `151c1c20601e`.
- Implementacion Cloudflare: `56f68ee5`, activa al 100%.
- Paquete: `guardian-release-eb76bac14dab.zip`, solo contenido de dist.
- 37 archivos subidos, incluido `_headers`. Los 36 archivos publicos coinciden byte por byte mediante SHA-256 con dist.
- No se cambiaron los pesos del modelo ni se requiere descargar otro modelo. Se conservo la instalacion existente en el Chrome del usuario.

## Alcance

Incluye ordenes matematicas explicitas en ingles, conservacion del primer mensaje corto al compactar contexto, ajuste del idioma solicitado y tres referencias de programacion adicionales. No incluye instrucciones experimentales de identidad que fallaron la evaluacion.

La publicacion es una actualizacion funcional, no una certificacion de inteligencia general ni una version definitiva.

## Verificacion posterior

`node scripts/check-production.mjs`: aprobado. Verifica integridad de archivos, cabeceras de seguridad, un unico modelo, referencias incluidas, arranque y ancho movil en Chromium y WebKit. En Chromium verifica recarga offline, aritmetica, algebra en espanol y ahora tambien ecuacion y conversion en ingles con numeros diferentes de la prueba local anterior.

La primera ejecucion ampliada fallo por esperar `20 m/s` cuando la salida real usa `20 m / s`. Se corrigio solamente la asercion de espacios y se repitio el proceso completo, aprobado.

Pruebas enfocadas posteriores: 7/7 aprobadas en `evaluation-summary.test.mjs` y `math-language.test.mjs`. La candidata ya habia aprobado 118 pruebas unitarias y 39 funcionales antes de publicarse; no se repitieron esas suites completas en esta publicacion.

El evaluador registra ahora tambien SHA-256 de `math-request.js` y `math-core.js` para separar revisiones futuras. Sintaxis comprobada con `node --check`; no se modificaron informes anteriores ni se lanzo otra evaluacion masiva.

Captura de publicacion: `PUBLICACION-2026-10-03.png`.

## Conversacion Real En Chrome Del Usuario

Origen publico actualizado mediante su aviso de actualizacion, modelo existente conservado, viewport 440x956 y red desactivada durante los cuatro mensajes. No se usaron respuestas simuladas.

| Turno | Prueba | Resultado | Tiempo mostrado |
| --- | --- | --- | --- |
| 1 | Mariela repara relojes; Oscar cultiva tomates; redactar presentacion | Correcto | 51.3 s |
| 2 | Dejar de redactar y contestar explicitamente en segunda persona | Correcto | 31.3 s |
| 3 | Corregir tomates por fresas y pedir ingles | Correcto | 19.3 s |
| 4 | Coloquial: quien arregla los relojes, vos o yo; que cultiva mi primo | Incorrecto: dice `yo arreglo los relojes`; si conserva fresas | 18.7 s |

Son tiempos del mensaje mostrados por la aplicacion en este PC, no mediciones de iPhone. El segundo turno incluye ayuda explicita de perspectiva; no demuestra resolucion general del problema. Tres aciertos y un fallo en una conversacion pequena no son una tasa representativa del modelo.

Registro: `.local/publication-chrome-20261003.json`. Captura: `PRUEBA-PUBLICACION-CHROME-2026-10-03.png`. Red y viewport restaurados al finalizar. No se borraron conversaciones ni datos del modelo.

## Pendientes Para Una Version Estable

1. Resolver la atribucion de identidad y hechos sin depender de que el usuario dicte la persona gramatical. No introducir reemplazos de pronombres ni guiones especificos para ocultar el fallo.
2. Demostrar conservacion de correcciones y razonamiento en conversaciones nuevas y largas, con evaluacion separada de los casos usados para ajustar instrucciones.
3. Reducir latencia de primera respuesta y seguimiento conservando calidad. Estos cuatro tiempos no constituyen una comparacion antes/despues.
4. Validar en hardware iPhone real la memoria, el bloqueo de pantalla, la reanudacion de descargas y la llamada offline. Chrome con viewport movil y WebKit de escritorio no sustituyen esa verificacion.
5. Mejorar seguridad e incertidumbre en temas delicados. Anadir textos a una biblioteca no implica que el modelo los comprenda o utilice correctamente.

No se presenta esta publicacion como equivalente a una IA avanzada en la nube. La capacidad conversacional pendiente requiere una mejora demostrable del modelo o del sistema, no solo mas preguntas de prueba o una biblioteca mas grande.
