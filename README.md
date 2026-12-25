# Xaya Core

**Una pregunta, varias apps.** Xaya (se pronuncia *Saya*) traduce peticiones en español a acciones locales. Funciona con JavaScript, sin dependencias, modelos remotos ni cuenta propia.

> ¿Qué tengo hoy?
>
> **Agenda.** Revisión a las 10.<br>
> **Recordatorios.** Preparar dos paquetes.

Versión experimental 0.2.0. El motor usa reglas explícitas. Siri aporta la voz, Atajos pasa el texto y Scriptable ejecuta el código en el iPhone. El motor solo consulta las fuentes necesarias para la frase reconocida.

## Probar en un minuto

Con Node.js 20 o posterior, desde la carpeta del proyecto, usa datos ficticios.

~~~sh
node demo.js "¿Qué tengo hoy?"
node demo.js "mis clases y agenda y mis proyectos"
node demo.js "tickets abiertos y qué falta reponer"
node demo.js "anota: revisar el prototipo"
node demo.js "¿Qué me falta entregar?"
node --test test.cjs
~~~

## iPhone · Siri y Atajos

1. Instala [Scriptable](https://scriptable.app/). Crea dos scripts llamados exactamente **XayaCore** y **Xaya**. Copia en cada uno el contenido del archivo JS correspondiente.
2. En Atajos crea **Pregúntale a Saya**. Añade **Solicitar entrada** de texto con la pregunta «¿Qué quieres consultar?».
3. Agrega la acción **Run Script** de Scriptable, elige **Xaya** y pasa la entrada anterior como parámetro. Habilita la ejecución en la app si el diálogo de confirmación lo requiere.
4. Añade **Mostrar resultado** con la salida del script. Ejecútalo primero con el teléfono desbloqueado y concede solo los permisos que quieras usar.
5. Di «Siri, pregúntale a Saya» y prueba «mi agenda», «mis pendientes» o «qué tengo hoy». Para probar una escritura, di «recuérdame comprar papel» y cancela el diálogo antes de comprobar que no se guardó.

La agenda abarca el día completo y las tareas incluyen todos los recordatorios incompletos. Se leen hasta tres títulos por fuente. Los recordatorios nuevos se guardan sin fecha y solo con confirmación en pantalla. Las expresiones de tiempo se conservan en el título. El adaptador de iPhone se ha probado con simulaciones, queda pendiente la validación física.

## Conectar otra aplicación

Cada app define sus propias frases y aporta funciones. Puedes combinar hasta cinco consultas en una sola pregunta con **y**. Xaya elimina repeticiones y pide aclarar una frase desconocida antes de leer datos.

| Ejemplo | Disponibilidad |
| --- | --- |
| ¿Qué tengo hoy? | Calendario y Recordatorios en Scriptable |
| Recuérdame llamar a Ana | Recordatorios con confirmación en pantalla |
| Mis clases y mis proyectos | Demo de educación y gestión de proyectos |
| Mi próximo viaje y mis libros | Demo de transporte y biblioteca |
| Luces encendidas | Demo de domótica |
| Tickets abiertos y qué falta reponer | Demo de soporte e inventario |
| Ventas de hoy y entregas pendientes | Demo de comercio |
| Anota: revisar la propuesta | Demo de escritura en memoria |

### Ejemplo de integración

~~~js
const {createAgent} = require('./XayaCore')
function assistant(app) {
  return createAgent({
    host: {confirm: message => app.showConfirmation(message)},
    skills: [
      {id:'issues', label:'Soporte', phrases:['casos abiertos','mis tickets'],
       read:async () => (await app.openTickets()).length + ' pendientes.'},
      {id:'notes', label:'crear nota', phrases:['anota'],
       write:text => app.createNote(text)}
    ]
  })
}
~~~

En Scriptable usa la misma interfaz con importModule y pasa tus conectores a createAgent en Xaya.js. Cada app requiere una interfaz autorizada que permita acceder a sus datos. El ejemplo usa funciones que debe proporcionar el desarrollador de la app.

- **agent.plan(text)** identifica la intención sin ejecutar conectores.
- **agent.ask(text)** consulta datos o prepara un borrador sin escribir.
- **agent.run(text)** también permite escrituras de una en una. Requiere que confirm devuelva el booleano true. Usa la sintaxis «acción: contenido» para escrituras personalizadas.
- Las funciones de lectura devuelven texto. Las de escritura deben lanzar un error si fallan. El contenido se pasa como texto literal.
- La ayuda enumera las frases personalizadas. Los conectores son código de confianza y deben respetar su contrato de lectura o escritura.

## Privacidad y contribuciones

El núcleo no realiza llamadas de red ni conserva conversaciones. Siri, la sincronización del dispositivo y los conectores externos tienen sus propias condiciones. Evita leer títulos privados en altavoces compartidos. Cada conector debe validar la cuenta y sus permisos. Nunca ejecutes texto dictado como código.

Se agradecen pruebas de variantes regionales, conectores y reportes reproducibles con datos ficticios. Evita subir credenciales, agendas o grabaciones personales. Antes de enviar cambios ejecuta las pruebas.

[Licencia MIT](LICENSE)
