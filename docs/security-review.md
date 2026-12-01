# Revisión de seguridad

Revisión estática y de dependencias: 21 de noviembre de 2026.

## Correcciones aplicadas

- `pnpm audit` no reporta vulnerabilidades conocidas en el árbol instalado: 0 bajas, 0 moderadas, 0 altas y 0 críticas en esta fecha.
- Se retiró `expr-eval`, que ya no publica una versión corregida para los avisos de contaminación de prototipos y ejecución de código. La calculadora aritmética usa ahora un analizador pequeño con gramática numérica cerrada, límite de 160 caracteres y sin `eval` ni ejecución de funciones.
- PDF.js se actualizó a 6.5.438. La extracción conserva `isEvalSupported: false` y destruye la tarea de carga al terminar.
- DOMPurify se actualizó a 3.4.18.
- `sharp`, opcional y transitivo de Transformers, queda fijado en 0.35.5 mediante `pnpm-workspace.yaml`.
- esbuild se actualizó a 0.28.2 para corregir un aviso de lectura de archivos del servidor de desarrollo en Windows.
- La búsqueda SQL escapa `_`, `%` y `\\` en prefijos. Un guion bajo de un identificador ya no funciona como comodín de `LIKE`.
- El API vuelve a validar la existencia de la cuenta en solicitudes autenticadas. El borrado requiere contraseña, límite de intentos y elimina conversaciones/mensajes dentro de una transacción.
- Los recibos “Leído” solo cambian mensajes que el destinatario ya descargó y el cursor se limita a esos registros.
- El Worker usa JWT HMAC con clave aleatoria guardada como secreto de Cloudflare; aplica límite de intentos a registro e inicio de sesión y restringe CORS a los dos dominios publicados.
- Los mensajes se escriben en D1 y el API los entrega con identificadores idempotentes. La sincronización periódica no repite consultas de lectura cuando no llegaron mensajes nuevos.
- La sala compartida usa una llave aleatoria de 256 bits; D1 solo guarda su hash SHA-256. Las solicitudes requieren esa llave y los envíos aplican límites por sala y dirección IP.

## Comprobaciones

- `pnpm audit --json`: cero avisos en producción y desarrollo.
- `pnpm test`: 212 aprobadas, incluidas validaciones de orden cronológico para fechas numéricas/ISO y secuencias del servidor.
- `pnpm --filter @guardian/messaging-server test`: 6 aprobadas, incluida búsqueda exacta con guion bajo, borrado de cuenta en PGlite y WebSocket que rechaza credenciales ausentes o inválidas y avisa solo al destinatario.
- Pruebas de navegador en Chrome: 39 aprobadas en escritorio y 39 en viewport móvil emulado, incluida sincronización paginada, cola sin conexión y recuperación de sesiones vencidas sin borrar mensajes locales.
- Worker/D1: pruebas locales y públicas con registro, login, búsqueda literal por prefijo, chat entre cuentas, reintento idempotente, recibos, CORS y borrado. En Pages, dos contextos de Chrome independientes probaron el chat publicado y la cola offline hasta confirmar la entrega única al reconectar.
- Sala compartida: Worker/D1 local comprobó creación sin cuenta, rechazo de acceso sin llave, mensajes idempotentes y cursores. Dos contextos independientes de Chrome crearon/abrieron una sala por enlace, intercambiaron mensajes y confirmaron entrega después de reconectar un dispositivo.

## Riesgos que siguen abiertos

- Mensajes no tienen cifrado de extremo a extremo; el servidor puede leerlos.
- El API ya está desplegado con Worker/D1 para internet normal. No habilita mensajería sin datos móviles ni una ruta de operador.
- No hay notificaciones push; el teléfono sincroniza mientras Mensajes está abierto y el navegador puede suspenderlo en segundo plano.
- No se hizo prueba física con dos iPhones ni una revisión profesional de seguridad.
- El borrado del servidor no puede retirar copias que otros dispositivos ya descargaron.
- Una sala compartida permite a cualquiera con el enlace leer y escribir; los apodos pueden suplantarse. El enlace no caduca ni se puede revocar en esta versión.
- Antes de usuarios reales aún se requiere aviso de privacidad, política de retención y revisión legal aplicable.
- Esta revisión de dependencias no equivale a una auditoría profesional de seguridad ni a una prueba real en iPhone/Safari.
