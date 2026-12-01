# Recuperacion tras recargar

Release: `88327ad97b50`. Cloudflare: `b5291b55`.

## Cambio

Un fallo de GPU al cargar o al generar se recuerda en sessionStorage, asociado al modelo y a la version del runtime. Durante una hora las nuevas cargas en esa pestana evitan repetir el intento de GPU. La preferencia no cambia el modelo, los pesos, el contexto ni el muestreo. La CPU ya seleccionada en memoria se conserva hasta otra carga del motor. Si el almacenamiento esta bloqueado, se mantiene la recuperacion en memoria anterior.

## Validacion

- 76 pruebas unitarias aprobadas.
- 24 pruebas automatizadas de navegador aprobadas.
- Nuevo caso en Chromium, Chromium movil y WebKit movil: fallo simulado de GPU, recuperacion con CPU, recarga real y carga directa por CPU sin consultar otra vez el adaptador. Esto usa un runtime simulado, no una conversacion con un modelo real.
- 36 hashes de produccion coinciden con la compilacion.
- Verificaciones publicas de arranque, cabeceras, interfaz movil, recarga offline y calculo aprobadas.
- Chrome del usuario: actualizacion aplicada por el boton Actualizar, cache `guardian-shell-v2-88327ad97b50` comprobada y modelo en estado listo sin volver a descargarlo.
- La primera comprobacion de hashes se ejecuto antes de terminar el despliegue y encontro el release anterior; se repitio tras finalizar y paso.

## Limites

No se ejecutaron nuevas conversaciones reales en esta ronda ni se midio un porcentaje de aceleracion. La mejora elimina reintentos redundantes tras un fallo, pero no acelera el procesamiento de tokens en CPU ni aumenta el conocimiento. No constituye una version definitiva ni una prueba fisica de iPhone.
