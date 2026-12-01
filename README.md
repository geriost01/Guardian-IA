# Guardián + ConectaCali

ConectaCali se integra en la PWA de Guardián como pantalla de Mensajes. La IA local sigue funcionando sin internet. El chat entre teléfonos necesita un servidor y una ruta de red autorizada.

## Estado real

1. El único enlace oficial para abrir e instalar Guardián es [guardian-534.pages.dev](https://guardian-534.pages.dev/). La IA y Mensajes aparecen dentro de esa misma aplicación. El Worker de Cloudflare queda como servicio interno del chat; no es un segundo enlace de Guardián para compartir.
2. El chat se usa sin cuenta ni contraseña. Un enlace con una llave aleatoria abre la misma sala en varios dispositivos; cada persona elige el nombre visible. En iPhone, el botón Invitar abre la hoja para compartir cuando Safari la ofrece; en otros navegadores copia el enlace. Cualquier persona con el enlace puede leer y escribir, y los nombres visibles no confirman identidad. Comparte el enlace solo con gente de confianza.
3. El chat entre dispositivos necesita internet para sincronizar. Sin conexión, los mensajes quedan en la cola local y se envían al reconectar. Mientras la sala está abierta, cada dispositivo consulta cambios aproximadamente cada 5 segundos; el navegador puede suspender esa sincronización en segundo plano.
4. Los mensajes usan TLS, pero no cifrado de extremo a extremo. Patrocinio de datos móviles: no habilitado ni simulado como tráfico real; requiere un convenio y una integración oficial.

La descarga del modelo conserva bloques confirmados en IndexedDB. Si Safari detiene la transferencia, “Continuar descarga” solicita una dirección temporal nueva y descarga únicamente el tramo pendiente; no borres los datos del sitio, porque eso también borra el progreso local.

Si Safari cierra o recarga la pestaña durante la activación, Guardián reconoce el intento interrumpido y espera una reactivación manual desde Descargas. El modelo ya guardado se conserva; no hace falta descargarlo otra vez.

## Pruebas

Desde la carpeta del proyecto:

    pnpm.cmd install
    pnpm.cmd build
    pnpm.cmd test
    pnpm.cmd --filter @guardian/messaging-server test

El test del servidor ejecuta migración y flujos de datos con PGlite, el motor PostgreSQL en WebAssembly. La API publicada usa Cloudflare D1; el backend Fastify/PostgreSQL se mantiene como alternativa local y de referencia. La conexión de operador sigue pendiente.

El build actual `37aaab93d10f` pasó 236 pruebas unitarias y 114 pruebas de navegador dirigidas a app, activación, almacenamiento y descarga en Chromium de escritorio, Chromium móvil y WebKit móvil. La descarga cubre pausas repetidas, offsets exactos de IndexedDB y reanudación por URL directa del CDN; la activación ahora presenta en vivo cada etapa y el tiempo transcurrido. La revisión de producción confirmó que 38 archivos coinciden con el build y que Chromium y WebKit guardan los 16 archivos del shell para abrir la app offline. En una comprobación en vivo, el CDN devolvió HTTP 206 en dos offsets; las respuestas se cancelaron tras leer encabezados, sin bajar otra vez el modelo. La prueba con el modelo real de 2,50 GB y pausas se ejecutó en un perfil WebKit temporal en una versión anterior, no en este release. `guardian-534.pages.dev` sigue siendo el único enlace oficial; el Worker queda como backend del chat y de la reanudación. Las pruebas WebKit de Windows no sustituyen una comprobación física en Safari/iPhone.

El flujo actual de Mensajes no crea cuentas ni contraseñas. Los datos de cuentas que se hubieran creado con versiones anteriores no se borran automáticamente; esta versión deja de mostrar su interfaz y no modifica esas cuentas en el servidor.

## Desarrollo local

Requisitos: Docker Desktop, Node.js 22 o superior y pnpm.

En PowerShell:

    Copy-Item .env.example .env
    [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))

Usa un valor aleatorio como POSTGRES_PASSWORD y otro como JWT_SECRET. Guárdalos solo en .env. Luego ejecuta:

    docker compose up --build -d
    Invoke-RestMethod http://localhost:8788/v1/health

En otra terminal, inicia la PWA:

    pnpm.cmd build
    pnpm.cmd start

En Mensajes configura http://localhost:8788. Esa dirección funciona en el mismo computador; un iPhone necesita una URL pública HTTPS y el origen exacto agregado a APP_ORIGINS. No publiques .env, contraseñas ni claves JWT.

### Worker de Mensajes en Cloudflare

El Worker y la base D1 están configurados en `messaging/worker/`. Wrangler usa el mismo sitio como assets estáticos y dirige `/v1/*` al API.

Antes de iniciar Wrangler local, crea una clave solo para desarrollo en PowerShell:

    $random = [Security.Cryptography.RandomNumberGenerator]::Create()
    $keyBytes = New-Object byte[] 48
    $random.GetBytes($keyBytes)
    $jwtSecret = [Convert]::ToBase64String($keyBytes)
    "JWT_SECRET=$jwtSecret" | Set-Content -NoNewline messaging/worker/.dev.vars

    npx wrangler --config messaging/worker/wrangler.toml d1 migrations apply guardian-messaging --local
    npx wrangler --config messaging/worker/wrangler.toml dev --local
    node messaging/worker/smoke-test.mjs

Para desplegar, configura una clave aleatoria como secreto `JWT_SECRET`, aplica las migraciones con `--remote` y publica con `wrangler deploy --config messaging/worker/wrangler.toml --keep-vars`. Nunca guardes la clave en el repositorio.

## Archivos

- src/messaging/: interfaz, transporte y cola local.
- messaging/worker/: API Cloudflare Worker, migración D1 y prueba de integración de dos cuentas.
- messaging/server/: API Fastify en TypeScript, PostgreSQL y tests.
- docker-compose.yml: API y base de datos para desarrollo local.
- docs/architecture.md, docs/validacion-operadores.md, docs/viabilidad.md, docs/testing-plan.md, docs/risks-roadmap.md y docs/security-review.md.

La PWA es el producto móvil oficial para Safari. El API de Mensajes y la ruta de reanudación funcionan en el Worker público de Cloudflare; la interfaz oficial se publica en Pages. No hay cifrado de extremo a extremo; revisa README-v2.md para la instalación de la IA local.
