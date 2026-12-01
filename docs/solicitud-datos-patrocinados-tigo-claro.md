# Evaluación de conectividad patrocinada para Guardián

**Uso:** ficha técnica y borrador para consultar con Tigo Business y Claro Empresas. No se ha enviado a los operadores ni existe un acuerdo activo.

## Estado confirmado

- El health check público de Guardián informa `sponsoredData: "not-authorized"`.
- La app y el API ya funcionan por internet convencional. El cliente guarda mensajes pendientes en el dispositivo si no hay conexión y los sincroniza después.
- Un acuerdo de datos patrocinados no crea cobertura celular ni permite entregar mensajes si el teléfono no tiene una ruta de red disponible.

## Tráfico actual que habría que evaluar

| Función | Dominio | Transporte |
| --- | --- | --- |
| Interfaz PWA | `guardian-534.pages.dev` | HTTPS, puerto 443 |
| API de Mensajes | `rough-resonance-17b6.yilberel.workers.dev` | HTTPS, puerto 443; REST con JSON |
| Modelo local de IA | `huggingface.co` y red de distribución asociada | Descarga separada de 2.497.280.736 bytes; conviene hacerla por Wi-Fi y dejarla fuera del patrocinio inicial |

### Opción para solicitar con un solo dominio

El Worker también sirve la PWA en su ruta raíz. Se verificó que `/`, `/manifest.json`, `/service-worker.js`, `/release.json` y `/v1/health` responden HTTP 200 en `rough-resonance-17b6.yilberel.workers.dev`, y el cliente selecciona ese mismo origen como API cuando la página se abre allí. Por tanto, se puede pedir que evalúen `https://rough-resonance-17b6.yilberel.workers.dev` como host único del chat. El dominio Pages separado sigue disponible como dirección principal, pero no sería necesario para la prueba de host único. El operador debe confirmar si acepta una aplicación alojada en `workers.dev`/Cloudflare.

La mensajería usa estos endpoints bajo `/v1/`:

- `GET /v1/health`
- `POST /v1/auth/register`, `POST /v1/auth/login`
- `GET /v1/users?query=...`
- `GET /v1/conversations`, `POST /v1/conversations`
- `GET /v1/sync?after=...`
- `POST /v1/conversations/{id}/messages/batch`
- `POST /v1/conversations/{id}/read`
- `DELETE /v1/account`

El chat envía texto y JSON autenticado por HTTPS. Los mensajes salientes se agrupan en lotes de hasta 20; el campo admite hasta 2.000 caracteres. Con Mensajes visible, el cliente sincroniza cada 5 segundos; después de errores aumenta el intervalo hasta 60 segundos. No hay WebSocket activo en el Worker de producción. El servidor recibe el texto y actualmente no hay cifrado de extremo a extremo.

La compilación actual publica unos 3,8 MiB de interfaz base. Los runtimes opcionales ocupan unos 68,7 MiB y se descargan al necesitarlos; el modelo no se descarga al abrir el chat. Estas cantidades pueden variar entre releases. Si el operador cubre solo el API, la primera carga desde una instalación nueva todavía necesitará Wi-Fi o datos para descargar la interfaz. Para la prueba inicial conviene pedir cobertura tanto del host de la PWA como del API, o usar el host único del Worker si el operador lo admite.

## Preguntas para cada operador

1. ¿Aceptan evaluar una PWA de mensajería de terceros para una oferta de datos patrocinados o tarifa cero en Colombia?
2. ¿El servicio cubre solo el API o también el dominio de la interfaz? ¿Pueden evaluar el host único `rough-resonance-17b6.yilberel.workers.dev`? ¿Incluye login, búsqueda, entrega y recibos?
3. ¿Qué modelo comercial, costos, volúmenes mínimos, requisitos de empresa y documentos solicitan?
4. ¿Admiten sitios en Cloudflare Pages y Workers, subdominios `pages.dev`/`workers.dev`, TLS y CORS? ¿Requieren dominio propio, direcciones IP fijas u otra arquitectura?
5. ¿Qué protocolos, puertos, límites de consumo y reglas para dominios/CDN debe cumplir la solución? ¿Se permite HTTPS de navegador móvil en Safari/PWA?
6. ¿Ofrecen una SIM de prueba o un entorno para verificar saldo cero, consumo por dominio y flujo de mensajes en ambos sentidos?
7. ¿Qué cargos o restricciones aplican a enlaces externos, descarga de la PWA, roaming, contenido multimedia y tráfico en segundo plano?

La integración debe usar únicamente los dominios, protocolos y condiciones que el operador autorice por escrito. No se debe disfrazar el tráfico como otra aplicación ni modificar APN, DNS o TLS para evitar medición.

## Borrador de solicitud

**Asunto:** Evaluación de datos patrocinados para la app de mensajería Guardián

Hola. Estamos desarrollando Guardián, una PWA de mensajería de texto para usuarios en Colombia, instalable desde Safari en iPhone. Queremos conocer si Tigo/Claro tiene un programa para evaluar datos patrocinados o tarifa cero para una aplicación de terceros.

El servicio usa una interfaz en `guardian-534.pages.dev` y un API HTTPS/JSON en `rough-resonance-17b6.yilberel.workers.dev`, ambos en puerto 443. También podemos probar con la PWA y el API desde el mismo dominio Worker: `https://rough-resonance-17b6.yilberel.workers.dev`. El chat permite registro e inicio de sesión, búsqueda por identificador, envío de texto y recibos. Los mensajes pendientes quedan en el teléfono cuando no hay conexión y se reintentan al reconectar. La descarga del modelo local de IA, de aproximadamente 2,50 GB, es separada y proponemos mantenerla fuera de cualquier oferta de chat.

¿Podrían indicarnos requisitos técnicos y comerciales, costos o volúmenes mínimos, dominios/protocolos aceptados, requisitos de empresa y pasos para una prueba controlada con SIM? También agradeceríamos confirmar si su solución admite una PWA en Safari y el uso de Cloudflare Pages/Workers.

Gracias.

## Prueba de aceptación si el operador autoriza

1. Instalar Guardián y descargar el modelo antes de la prueba, usando Wi-Fi.
2. Usar una SIM de prueba preparada por el operador, apagar Wi-Fi y comprobar registro/login, búsqueda, chat en ambos sentidos y recibos.
3. Registrar consumo y saldo del operador antes y después; repetir cada flujo con Tigo y Claro por separado.
4. Probar una interrupción intencional: el mensaje debe quedar pendiente y entregarse una sola vez al recuperar la ruta autorizada.
5. Aceptar la integración solo si el operador confirma la clasificación y la prueba demuestra que las operaciones incluidas no descuentan datos bajo las condiciones pactadas.

## Contactos oficiales para iniciar la consulta

- [Tigo Business: datos patrocinados](https://www.tigo.com.co/medianas/movilidad/datos-patrocinados). La página describe patrocinio de apps y servicios web para usuarios móviles Tigo prepago y pospago. Publica la línea de ventas `#503`, y un enlace al WhatsApp oficial de asesoría para empresas: [WhatsApp Tigo Business](https://api.whatsapp.com/send/?app_absent=0&phone=573003303030). También publica la línea de ventas empresarial `01 8000 420 000`.
- No encontré un correo comercial público de Tigo para esta solicitud. Su canal de correo empresarial publicado es un sistema de soporte técnico para clientes autorizados, así que no se usó para una consulta comercial.
- [Claro Empresas](https://www.claro.com.co/empresas/): formulario de contacto y WhatsApp de ventas `311 200 0000`. Claro documentó un producto empresarial de datos patrocinados para páginas y apps en su [Informe de Sostenibilidad 2020](https://www.claro.com.co/portal/co/pdf/Informe_de_Sostenibilidad_Claro_2020-.pdf); hay que confirmar si esa oferta sigue disponible y bajo qué condiciones.
- No confundir el producto empresarial de patrocinio con **Free Apps** de Claro: sus [términos publicados](https://www.claro.com.co/portal/co/legal-regulatorio/lightbox/descripcion-ED-16.html) describen una experiencia de apps patrocinadas que requiere Android y explícitamente no aplica a iOS; no confirma por sí sola la compatibilidad con Guardián en Safari.
- [CRC: estudio sobre servicios OTT y datos patrocinados](https://www.crcom.gov.co/system/files/Biblioteca%20Virtual/Estudio%20sobre%20el%20rol%20de%20los%20servicios%20%C2%ABOver%20the%20Top%C2%BB%20en%20Colombia%E2%80%932024/Rol-servicios-OTT-2024-VF.pdf)

**Estado de contacto (19 de noviembre de 2026):** no hay patrocinio activo. Se envió una consulta informativa a `contactopyme.co@claro.com.co` desde `benjamindejesusrios@gmail.com`, preguntando si existe un programa gratuito compatible con Guardián y dejando explícito que no se autorizan cargos, contratos ni activaciones. La respuesta está pendiente. No se encontró correo comercial público para Tigo. Su WhatsApp oficial requiere que el usuario vincule Chrome desde su iPhone; el usuario autorizó usarlo solo para esta consulta y debe escanear el QR abierto en Chrome. Vincularlo permite que Chrome muestre los chats de WhatsApp de esa cuenta. No se ha enviado información a Tigo ni se ha aceptado ningún costo.
