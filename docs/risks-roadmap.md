# Riesgos y siguientes etapas

## Límites actuales

1. No hay convenio ni ruta patrocinada habilitada.
2. No hay backend público HTTPS desplegado.
3. Migración y consultas pasaron con PGlite (motor PostgreSQL en WebAssembly); Docker Compose y un servidor PostgreSQL externo aún no se ejecutaron.
4. Safari puede suspender procesos en segundo plano; reintento al abrir o al recibir evento de red.
5. El servidor ve los textos: no existe cifrado E2E.
6. El borrado de cuenta con reautenticación ya elimina conversaciones y mensajes del servidor y del dispositivo actual. Faltan política de retención, aviso de privacidad y revisión de Ley 1581 antes de usuarios reales; las copias descargadas por otras personas no se pueden retirar de sus teléfonos.
7. JWT queda en IndexedDB; requiere revisión independiente para producción.
8. No se midieron bytes reales, ni se probaron teléfonos a >10 km.
9. No hay notificaciones con Safari cerrado, grupos, adjuntos o control de abuso completo.

## Hoja de ruta

1. **MVP de código:** PWA integrada, cola local, API Fastify, PostgreSQL schema, cuentas, chat individual, estados, sync/WebSocket y tests simulados.
2. **Validación local:** instalar Docker Desktop; migrar y probar dos cuentas con PostgreSQL real, reinicio, CORS, tokens, idempotencia y límites.
3. **Servidor seguro:** elegir proveedor y base con costo aceptable, dominio HTTPS, backups, monitorización, retención y aviso de privacidad. No se ha confirmado hosting permanente gratuito.
4. **Piloto convencional en Cali:** dos teléfonos >10 km, medir reconexión y bytes.
5. **Piloto operador:** enviar solicitud, obtener contrato y pruebas SIM aprobadas; configurar transporte real.
6. **Lanzamiento público:** implementar E2EE con protocolo reconocido, retención y exportación definidas, aviso/consentimiento y auditoría antiabuso. El borrado de cuenta ya está disponible, pero no reemplaza esas medidas.
