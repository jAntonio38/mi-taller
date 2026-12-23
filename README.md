# Mi taller

App para Android que lleva el control de un taller automotriz. Una app de JJ Studio.

La descarga está en **Releases**: `MiTaller.apk`. Funciona desde Android 8.

## Qué hace

- Órdenes de trabajo con placas, cliente, falla y estado. La falla se puede dictar.
- Historial por auto y lista de trabajos terminados sin pagar.
- Cotización de piezas y mano de obra, con el mensaje listo para WhatsApp.
- Escáner OBD2 con adaptadores ELM327, Bluetooth clásico o BLE: fallas, datos en vivo y borrado. Trae un modo de práctica.
- Prepara la pregunta para Claude, o la búsqueda en Google, sin placas ni datos del cliente.
- Copia de seguridad y aviso de versiones nuevas.

Los datos se guardan solo en el teléfono.

## Estructura

Sigue la organización de las otras apps de JJ Studio, pero sin React ni Capacitor: es HTML y JavaScript, y una
sola clase de Java que da el Bluetooth y los archivos.

- `app/`: pantallas, estilos, versión y actualizaciones. Las novedades se anotan en `CHANGELOG`, en `app/version.js`.
- `components/JJStudio.*`: el sello de JJ Studio. El CSS es el mismo archivo de las otras apps; el dibujo está pasado a JavaScript.
- `helpers/`: lector del ELM327, códigos de falla y lo que se le pide al teléfono.
- `android/`: `Main.java` y `build.sh`.

Abre `index.html` en el navegador para verla. `npm run check` comprueba el lector del escáner.

## Publicar

Cada cambio en `main` compila el APK y lo publica en Releases.

El APK se firma siempre con la misma clave, para que cada versión se instale encima de la anterior sin perder datos.
Está en los secretos `TALLER_FIRMA` (el archivo .jks en base64) y `TALLER_FIRMA_CLAVE`. Sin ellos no se publica.
