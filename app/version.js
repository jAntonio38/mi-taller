// Datos de la versión. android/build.sh pone el número y el repositorio al compilar en GitHub.
const APP_VERSION='';
const REPO='';
// Nombre de la prueba (por ejemplo «7a»), solo en las versiones que no se publican.
const PRUEBA='';
// Novedades de cada versión, lo más nuevo arriba. El número es el de la compilación en GitHub.
const CHANGELOG=[
  ['8','1 ene 2027',[
    'Motos en 3D: de trabajo, motoneta, deportiva, naked, doble propósito, aventura y custom. Se ven por dentro, con su motor, bujía, cadena y demás.',
    'Elige «Auto» o «Moto» antes de conectar. Si escribes el modelo, la app casi siempre lo reconoce sola.',
    'La voz, los textos y la IA también hablan de motos.']],
  ['7','30 dic 2026',[
    'El auto en 3D, con nueve tipos de carrocería: se gira con el dedo y se ve por dentro, con la zona de cada falla iluminada.',
    'Datos del auto por su VIN: marca, modelo, año, motor y más. Se pueden pasar a la orden con un toque.',
    'Sección «Gráfica»: hasta tres datos a la vez, en tiempo real.',
    'Grabaciones: marca el momento de la falla, guárdala en la orden y revísala después.',
    'Pregunta a la IA cómo reparar la falla sin salir de la app, y guarda la conversación en la orden.',
    'Voz que avisa: «Auto conectado», «Buscando fallas», «Dos códigos encontrados». Se elige o se apaga en Ajustes.',
    'Animación nueva al conectar: el auto aparece como holograma y una luz lo recorre.',
    'Diseño nuevo: el escáner es una sola pantalla, con menús más claros y el logo de cada marca.',
    'La verificación se explica mejor: pendiente no significa falla.']],
  ['6','30 dic 2026',[
    'Número de serie (VIN) también en autos General Motors de los noventa y principios de los dos mil. Si el auto no lo entrega, la app lo dice.',
    'Al borrar fallas, la app confirma también en autos que no contestan cuando ya no hay códigos.',
    'El aviso de check engine se actualiza después de borrar.',
    'Más códigos explicados, como el P0650, y más espacio para leerlos.']],
  ['5','29 dic 2026',[
    'Sección «Mezcla y oxígeno»: sensores de oxígeno, control de mezcla (abierto o cerrado) y ajustes de los dos bancos.',
    'Posición del pedal, para compararla con el acelerador.',
    'Cuadro congelado: cómo iba el motor cuando se registró la falla. Se guarda en la orden.',
    'Verificación: qué pruebas de emisiones ya terminó el auto y cuáles faltan.',
    'Número de serie (VIN) y software. Si el auto ya está en el taller, la app lo reconoce.',
    'Códigos permanentes, en los autos que los tienen.']],
  ['4','26 dic 2026',[
    'Tablero nuevo: la aureola se enciende con las revoluciones, en tiempo real, con gráfica y máximo.',
    'Más datos del auto: batería, acelerador, flujo de aire, ajustes de combustible y otros, según lo que tenga cada uno.',
    'Animación al conectar, con los pasos: Bluetooth, escáner y auto.',
    'Al borrar fallas se quitan de la pantalla y la app vuelve a leer el auto para confirmar.',
    'Más códigos explicados en español.',
    'La app se actualiza desde aquí mismo, sin pasar por el navegador.']],
  ['1','23 dic 2026',[
    'Órdenes, historial por placas y cotizaciones para WhatsApp.',
    'Escáner ELM327 por Bluetooth: lee y borra fallas, y prepara la pregunta para la IA.',
    'Dicta la falla en lugar de escribirla.',
    'Lista de los trabajos terminados que te deben.',
    'La app avisa cuando hay una versión nueva.',
    'Sello de JJ Studio: el monograma JJ se convierte en Chispa, la estrellita con audífonos (un toque lo salta).']],
];

/* Obras de otras personas que usa la app: nombre, crédito, licencia y liga */
const LICENCIAS=[
  ['Modelos 3D de los autos','«Generic passenger car pack» de Comrade1280 (sketchfab.com/comrade1280). Se modificaron: se convirtieron de formato, se redujeron las texturas, y se cambian el color, los asientos y las placas.','Creative Commons Atribución 4.0','https://creativecommons.org/licenses/by/4.0/deed.es'],
  ['Página original de los modelos','Sketchfab, publicados en 2017.','Ver los modelos','https://sketchfab.com/3d-models/generic-passenger-car-pack-20f9af9b8a404d5cb022ac6fe87f21f5'],
  ['Modelos 3D de las motos','Biblioteca gratuita de Mint (mint.gg). Se redujeron y se les puede cambiar el color.','CC0 1.0, dominio público','https://creativecommons.org/publicdomain/zero/1.0/deed.es'],
  ['three.js 0.160','Dibuja los autos en 3D. © 2010-2023 three.js authors.','Licencia MIT','https://github.com/mrdoob/three.js/blob/r160/LICENSE'],
  ['Barlow y Baloo 2','Tipos de letra. Barlow es de Jeremy Tribby; Baloo 2, de Ek Type.','SIL Open Font License 1.1','https://openfontlicense.org'],
  ['Simple Icons','Dibujos de los logos de marcas.','CC0 1.0','https://github.com/simple-icons/simple-icons/blob/develop/LICENSE.md'],
  ['Datos por VIN','Base de datos pública vPIC de la NHTSA, Estados Unidos.','Ver vPIC','https://vpic.nhtsa.dot.gov/api/'],
];
