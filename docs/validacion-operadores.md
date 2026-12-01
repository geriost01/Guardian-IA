# Matriz de operadores

Fuentes públicas revisadas el 18 de noviembre de 2026. “No confirmado” significa que no se halló evidencia pública suficiente; no demuestra que no exista oferta privada.

| Operador | Evidencia y compatibilidad | Saldo cero / paquete inactivo | Convenio, dominios y costo |
| --- | --- | --- | --- |
| Tigo | Tigo Business publica Datos Patrocinados para apps/web y menciona bolsas por servicio. Explicita usuarios Tigo prepago y pospago. https://www.tigo.com.co/medianas/movilidad/datos-patrocinados | No confirmado. La página no garantiza saldo cero ni ausencia de paquete activo. | Requiere consulta comercial; bolsa, protocolos, dominios, límites y precios no publicados en la ficha. |
| Claro | No se identificó ficha pública actual dedicada a patrocinar una app externa de chat. Respuesta de Claro a CRC en 2021 menciona que términos de ciertos planes pueden excluir consumo de algunas apps; no acredita un producto actual para ConectaCali. https://www.claro.com.co/empresas/ ; https://www.crcom.gov.co/system/files/Biblioteca%20Virtual/Aportes%20a%20la%20Consulta%20de%20Neutralidad%20de%20Red%20por%20parte%20del%20PRST%20CLARO/Respuesta_CLARO.pdf | No confirmado en prepago ni pospago para terceros. | Solicitar propuesta B2B, costo, cobertura, reglas y allowlist. |
| Movistar | Términos de Mi Movistar describen uso de esa app sin consumo de datos dentro del servicio en Colombia; no prueba patrocinio de una app externa. https://descubre.movistar.co/tyc-aplicaciones-aplicacion-movil/ | No confirmado para saldo cero o sin paquete. | Preguntar por oferta para terceros, DNS, WSS, dominios y costos. |
| WOM | Documento pospago publicado para una oferta de 2025 describe apps que pueden seguir tras consumir GB del plan. Su vigencia debe confirmarse y no acredita patrocinio para ConectaCali. https://wom.co/media/wysiwyg/TyC/Historicos/2025/Terminos_y_condiciones_Pospago_Abril.pdf | No confirmado. Agotar GB no equivale a saldo cero ni ausencia de paquete activo. | Consultar vigencia, prepago, alcance, precio y tráfico externo. |
| Virgin Mobile | Términos describen bolsas de datos y chat de WhatsApp; son recursos de una bolsa y no acreditan patrocinio de un servidor externo. https://virginmobile.co/terminos-y-condiciones/ | No confirmado. | Consultar patrocinio externo y, si corresponde, operador anfitrión, dominios, protocolos, costo y condiciones. |

## Información para la solicitud

Entregar razón social/NIT, responsable técnico y de privacidad, URL, dominios, DNS, IP/CDN, TLS, WSS, IPv4/IPv6, tamaños y tasas medidos, número de SIMs, modalidades y área de prueba.

## Preguntas comerciales para piloto

Asunto: Solicitud de evaluación de datos patrocinados/conectividad móvil para piloto en Cali.

Desarrollamos Guardián/ConectaCali, mensajería de texto que guarda localmente y entrega por HTTPS solo al existir una ruta autorizada. Solicitamos confirmar:

1. Compatibilidad prepago y pospago.
2. Si funciona con saldo en cero y sin paquete activo, o exige una línea/paquete vigente.
3. Comportamiento al agotar bolsa, vencer el periodo o perder cobertura.
4. Dominios, IP/CDN, DNS, SNI, certificados, HTTPS/WSS, IPv4/IPv6, puertos y APN privado requeridos.
5. Límites de tamaño, solicitudes, tasa y sesiones.
6. Requisitos de convenio, seguridad, tratamiento de datos y aprobación.
7. Precio, consumo mínimo, vigencia, SLA y costo de prueba.
8. SIMs de ensayo y contacto técnico para dos teléfonos separados más de 10 km.
9. Evidencia y métricas necesarias para certificar.

No se usarán túneles, falsificación de dominios ni técnicas para eludir cobros. El piloto requiere autorización y configuración oficial.
