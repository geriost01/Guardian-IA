# Arquitectura integrada

Fecha de implementación inicial: 18 de noviembre de 2026.

## Una aplicación

Guardián ya es una PWA instalable desde Safari, con IA local, IndexedDB e instalación offline. Mensajes se agregó dentro de la misma aplicación para conservar una sola instalación y experiencia en iPhone. No se creó una segunda app Flutter porque eso duplicaría la instalación y separaría el chat del producto Safari existente.

La pantalla de Mensajes y la cola local abren sin internet. El intercambio entre teléfonos necesita conexión al servidor; guardar un mensaje offline no significa transmitirlo.

## Componentes

- Cliente PWA: JavaScript empaquetado por el build actual. Guarda salas, mensajes, ajustes y salida pendiente en IndexedDB. La forma principal de chat no pide cuenta, correo ni contraseña.
- Descarga de IA: confirma bloques de 4 MiB en IndexedDB y reanuda desde el último byte confirmado. Pausar una descarga guarda también el bloque parcial; la interfaz descarta actualizaciones de progreso antiguas para no mostrar un valor anterior después de reanudar.
- Reanudación en Safari: `GET /v1/model-resume?offset=...` entrega una URL temporal directa del CDN de Hugging Face. El navegador envía `Range` a esa URL, evitando depender de que Safari conserve la cabecera durante una redirección. El cliente valida el offset y el host permitido, y comprueba el `Content-Range` antes de guardar bytes.
- Activación interrumpida: el navegador persiste la etapa actual de carga. Si la app vuelve a abrirse con una activación aún marcada como `running`, conserva el diagnóstico, la marca como interrumpida y no vuelve a iniciar el motor automáticamente; el usuario puede reintentarlo manualmente desde el archivo local.
- API de producción: Cloudflare Worker por HTTPS y Cloudflare D1 para salas compartidas y, opcionalmente, cuentas y conversaciones clásicas. El servidor Fastify/PostgreSQL es una implementación de referencia y pruebas; no es el endpoint de la app publicada.
- Sincronización de producción: REST/JSON sobre HTTPS. Mientras Mensajes está abierto y visible, la app consulta cambios cada 5 segundos; tras fallos, aumenta progresivamente hasta 60 segundos. El Worker publicado no implementa WebSocket y el cliente de producción no lo activa.
- StandardInternetTransport: HTTPS al Worker publicado. SponsoredDataTransport se niega a enviar si falta un adaptador autorizado; que exista esta clase no habilita tráfico patrocinado.
- SponsoredDataTransport: se niega a enviar mientras no exista adaptador autorizado.
- MockSponsoredTransport: simulación usada solo en pruebas.

## Sala compartida sin cuenta

- Un dispositivo crea una sala y comparte el enlace de invitación. Otros dispositivos abren el enlace y eligen un nombre de usuario visible. Cada navegador guarda el mismo acceso en IndexedDB; todos ven la misma conversación. La pantalla principal no ofrece registro, inicio de sesión ni campos de contraseña; las rutas de cuentas antiguas se conservan solo para compatibilidad del servidor.
- La llave es 256 bits aleatorios y se transporta en el fragmento `#sala=` del enlace, por lo que no se envía al servidor como ruta ni consulta. D1 guarda solo el hash SHA-256 de la llave.
- Quien tenga el enlace puede leer y escribir en la sala, y puede escoger cualquier nombre visible. No hay identidad verificada, recibos de leído ni cifrado de extremo a extremo. No reenvíes el enlace a personas que no deban ver el historial.
- El chat abierto sincroniza cada cinco segundos. Sin internet, los mensajes quedan en IndexedDB y se reintentan al reconectar; no llegan al otro dispositivo hasta que vuelva la conexión.
- La sala compartida no caduca ni tiene revocación de enlace en esta versión. Si el enlace se comparte por error, quienes lo recibieron conservan acceso.

## Estados

| Estado | Significado |
| --- | --- |
| Pendiente | Guardado en el teléfono; el servidor no lo confirmó. |
| Enviado | Guardado por el servidor. No implica que el destinatario lo recibió. |
| Recibido | El teléfono destinatario descargó el mensaje. |
| Leído | El destinatario abrió la conversación y confirmó lectura. |

La cola agrupa hasta 20 mensajes. Reintenta con los mismos identificadores para evitar duplicados.

## API

- POST /v1/auth/register y /v1/auth/login
- GET /v1/users?query=...
- POST /v1/conversations y GET /v1/conversations
- DELETE /v1/account (exige volver a confirmar la contraseña; elimina la cuenta y sus conversaciones)
- POST /v1/conversations/:id/messages/batch
- POST /v1/conversations/:id/read
- GET /v1/sync?after=...
- GET /v1/health
- GET /v1/model-resume?offset=... (ruta pública de descarga; solo offsets válidos del modelo)
- POST /v1/rooms
- GET /v1/rooms/:id/messages?after=...
- POST /v1/rooms/:id/messages/batch

Cada mensaje genera un evento de sincronización para ambas cuentas. Así, una sesión nueva del remitente puede recuperar lo que envió y conservar el nombre de su amigo en la lista. Descargar el evento en el teléfono del remitente no cambia el estado a “recibido”; ese estado solo avanza cuando lo sincroniza la cuenta destinataria.

## Seguridad y privacidad

- Contraseñas: scrypt con sal individual; no se guardan en el teléfono.
- HTTPS fuera de localhost; el Worker permite los orígenes configurados.
- JWT de 12 horas en IndexedDB. El aislamiento del sitio en Safari no equivale a una bóveda nativa de Keychain.
- Entradas limitadas, autorización por conversación y rate limits básicos.
- El borrado de cuenta requiere reautenticación; la eliminación de conversaciones, mensajes y eventos del servidor usa una transacción. Los mensajes descargados previamente por la otra persona pueden seguir en su dispositivo.
- El servidor puede leer el texto; TLS no es cifrado de extremo a extremo.
- El borrado de cuenta exige contraseña y borra conversaciones del servidor. Aún faltan política de retención y aviso de privacidad publicados; antes de usuarios reales se requiere definir consentimiento, atención de derechos y responsables conforme a la Ley 1581 de 2012.
- Un recibo de lectura solo puede avanzar sobre mensajes que el destinatario ya descargó; el servidor limita el cursor a los mensajes confirmados.
- Sin adjuntos, grupos, llamadas, notificaciones push ni controles de bloqueo/reporte.

## Límite de conectividad

No se falsifica APN, host, SNI ni facturación. El operador debe provisionar la ruta. Una VPN no crea una ruta si la SIM carece de ella.

1. Internet convencional: API Worker/D1 pública en `rough-resonance-17b6.yilberel.workers.dev`.
2. Simulación: solo lógica automatizada; nunca prueba de red móvil ni exención de cobro.
3. Saldo cero: no habilitado; requiere aprobación/provisión del operador y prueba física autorizada con SIM de Tigo y Claro.

El único punto de entrada oficial para usuarios es `https://guardian-534.pages.dev/`, que entrega la PWA con IA local y Mensajes integrados. El Worker `rough-resonance-17b6.yilberel.workers.dev` queda como backend interno para sincronizar el chat; su dominio no se presenta como una segunda aplicación ni como enlace para compartir. Se conserva el origen Pages para mantener los datos locales y el modelo descargado en dispositivos que ya lo usan. La descarga del modelo de IA es una transferencia separada de unos 2,50 GB y no está incluida en el tráfico del chat.
