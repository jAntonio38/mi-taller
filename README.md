# Mi taller

App para Android que lleva el control de un taller automotriz. Una app de JJ Studio.

La descarga está en **Releases**: `MiTaller.apk`. Funciona desde Android 8.

## Qué hace

- Órdenes de trabajo con placas, cliente, falla y estado. La falla se puede dictar.
- Historial por auto y lista de trabajos terminados sin pagar.
- Cotización de piezas y mano de obra, con el mensaje listo para WhatsApp.
- Escáner OBD2 con adaptadores ELM327, Bluetooth clásico o BLE: fallas, datos en vivo y borrado. Trae un modo de práctica.
- Pregunta a la IA (Gemini) dentro de la app cómo reparar la falla, con preguntas de seguimiento. También abre Claude o Google.
- Tablero en vivo: revoluciones en tiempo real y los demás datos que tenga cada auto.
- El auto en 3D según su tipo de carrocería, con la zona de cada falla iluminada, y sus datos por VIN.
- Gráficas de hasta tres datos y grabaciones con marcas, que se guardan en la orden.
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

## El auto en 3D y los datos por VIN

`components/Car3D.js` muestra modelos genéricos por tipo de carrocería, sin marca. Vienen de «Generic passenger car pack» de
Comrade1280 (CC BY 4.0, con crédito en Ajustes → Licencias y en `static/autos/LICENCIA.txt`). `scripts/autos/` los convierte de FBX a
`static/autos/*.js`, con texturas incluidas, para usarlos sin internet; cada uno se lee la primera vez que se necesita.
Las motos (`m-*.js`) son de la biblioteca de Mint (CC0) y se preparan con `scripts/autos/motos.py` y `motos.js`.

`helpers/vin.js` consulta [vPIC](https://vpic.nhtsa.dot.gov/api/), la base pública de la NHTSA, solo con los primeros 11
caracteres del VIN: el número de serie de cada auto no sale del teléfono.

## La IA

La app llama a Gemini directo desde el teléfono (`helpers/ia.js` y `ia()` en `Main.java`), sin servidor propio, y la respuesta aparece
conforme llega. Si un modelo falla o tarda, pregunta al siguiente sin que la persona haga nada. Cada persona pega
su clave en Ajustes; se guarda en un archivo privado del teléfono, fuera de las copias de seguridad, y nunca va en el código.
Antes de enviar se quitan de lo escrito las placas, el VIN, el teléfono y el nombre del cliente de la orden elegida.

## La voz

Son 82 frases grabadas con ElevenLabs en dos voces, «Leticia» y «Juan», en `static/voz/`. Se reproducen sin internet y sin
gastar créditos. Para agregar o cambiar frases: se editan en `scripts/voz/frases.json`, se graban seguidas con
`<break time="1.5s" />` entre ellas y se cortan con `scripts/voz/cortar.py`.

## Logos

Los logos de `components/brands.js` vienen de [Simple Icons](https://simpleicons.org) y son marcas de sus dueños; solo se usan para
reconocer el auto. Las marcas que no están llevan una insignia con su inicial.

## Probar sin publicar

El trabajo en curso va en la rama `pruebas`, que no publica nada. `PRUEBA=7a ./android/build.sh` hace `MiTaller-Prueba.apk`,
que se instala aparte de la app de verdad, con sus propios datos.

## Publicar

Cada cambio en `main` compila el APK y lo publica en Releases.

El APK se firma siempre con la misma clave, para que cada versión se instale encima de la anterior sin perder datos.
Está en los secretos `TALLER_FIRMA` (el archivo .jks en base64) y `TALLER_FIRMA_CLAVE`. Sin ellos no se publica.
