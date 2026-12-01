# Viabilidad técnica y comercial

El chat es viable con internet convencional. Enviar sin comprar datos solo es viable si un operador habilita oficialmente el acceso al backend o un mecanismo empresarial patrocinado. La evidencia pública revisada no permite prometer conectividad con saldo cero y sin paquete activo.

Guardián conserva el mensaje localmente y lo entrega cuando reaparece una ruta autorizada. Esto permite avanzar con el software sin convenio, pero no reemplaza el acuerdo comercial.

## Referencia Tigo

Tigo Business publica Datos Patrocinados para aplicaciones y servicios web de organizaciones. Describe bolsas de datos por aplicación/servicio y compatibilidad con líneas Tigo prepago y pospago. No confirma que funcione sin saldo o sin paquete de datos activo, ni publica en esa página dominios, protocolos, límites o precio. Primera consulta comercial sugerida: https://www.tigo.com.co/medianas/movilidad/datos-patrocinados

## Diseño

- PWA conecta por HTTPS al servidor.
- Operador debe confirmar si puede autorizar DNS, dominios, IP/CDN, TLS, WSS, IPv4/IPv6 y los endpoints.
- Si WSS no está autorizado, se necesita una modalidad oficial alternativa; no se cambia protocolo para eludir reglas.
- La integración real va detrás de SponsoredDataTransport; internet normal sigue disponible.
- Medir bytes por registro, búsqueda, mensaje, confirmación y sincronización; no publicar estimaciones como medidas.

## Dependencias

1. Acuerdo de patrocinio o conectividad empresarial.
2. Confirmación escrita para prepago/pospago, saldo cero y paquete agotado.
3. Costo, bolsa, vigencia, límites, SLA y cobertura.
4. Servidor público HTTPS, PostgreSQL, backups y monitorización.
5. Revisión de privacidad y protección de datos antes de un piloto.

No se implementan túneles no autorizados, dominios falsificados ni evasión de cobros.

## Referencias para revisión legal

La CRC publicó un estudio sobre neutralidad, transparencia y ofertas patrocinadas: https://www.crcom.gov.co/system/files/Biblioteca%20Virtual/Estado%20de%20la%20Neutralidad%20de%20Red%20en%20Colombia%202021/Estudio_Neutralidad_CRC_2021.pdf. La compilación jurídica CRC C-206 de 2025: https://normograma.crcom.gov.co/crc/compilacion/docs/c-206_2025.htm. La Ley 1581 de 2012: https://www1.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981.

El equipo legal debe confirmar regulación y obligaciones actuales; estas referencias no sustituyen revisión jurídica.
