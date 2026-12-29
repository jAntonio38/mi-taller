# Mi taller

App para Android que lleva el control de un taller automotriz. Una app de JJ Studio.

La descarga está en **Releases**: `MiTaller.apk`. Funciona desde Android 8.

## Qué hace

- Órdenes de trabajo con placas, cliente, falla y estado. La falla se puede dictar.
- Historial por auto y lista de trabajos terminados sin pagar.
- Cotización de piezas y mano de obra, con el mensaje listo para WhatsApp.
- Escáner OBD2 con adaptadores ELM327, Bluetooth clásico o BLE: fallas, datos en vivo y borrado. Trae un modo de práctica.
- Prepara la pregunta para Claude, o la búsqueda en Google, sin placas ni datos del cliente.
- Tablero en vivo: revoluciones en tiempo real y los demás datos que tenga cada auto.
- Revisión: cuadro congelado, pruebas de emisiones para la verificación, códigos permanentes, VIN y software.
- Copia de seguridad, y actualización desde la propia app.

Los datos se guardan solo en el teléfono.

## Estructura

Sigue la organización de las otras apps de JJ Studio, pero sin React ni Capacitor: es HTML y JavaScript, y unas
pocas clases de Java que dan el Bluetooth, los archivos y las actualizaciones.

- `app/`: pantallas, estilos, versión y actualizaciones. Las novedades se anotan en `CHANGELOG`, en `app/version.js`.
- `components/JJStudio.*`: el sello de JJ Studio. El CSS es el mismo archivo de las otras apps; el dibujo está pasado a JavaScript.
- `helpers/`: lector del ELM327, códigos de falla y lo que se le pide al teléfono.
- `components/Dash.*` y `Connect.js`: el tablero y la animación al conectar. `helpers/pids.js` dice qué datos se leen.
- `components/UpdateBox.js` y `Updater.java`: bajan el APK publicado, revisan que sea Mi taller, más nuevo y con la misma
  firma, y abren el instalador. La dirección de descarga está fija en `Updater.java`.
- `android/`: las clases de Java y `build.sh`.

Abre `index.html` en el navegador para verla. `npm run check` comprueba el lector del escáner.

## Publicar

Cada cambio en `main` compila el APK y lo publica en Releases.

El APK se firma siempre con la misma clave, para que cada versión se instale encima de la anterior sin perder datos.
Está en los secretos `TALLER_FIRMA` (el archivo .jks en base64) y `TALLER_FIRMA_CLAVE`. Sin ellos no se publica.
