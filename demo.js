// Synthetic data. Changes last for this process only.
const {createAgent} = require('./XayaCore')
const notes = []
const skills = [
  ['projects', 'Proyectos', 'mis proyectos', 'Dos revisiones de diseño pendientes.'],
  ['school', 'Escuela', 'mis clases', 'Fotografía a las 11.'],
  ['travel', 'Viajes', 'mi próximo viaje', 'Tren a Puebla el viernes.'],
  ['support', 'Soporte', 'tickets abiertos', 'Tres casos sin asignar.'],
  ['library', 'Biblioteca', 'mis libros', 'Un préstamo vence el jueves.'],
  ['home', 'Casa', 'luces encendidas', 'Sala y estudio.'],
  ['stock', 'Inventario', 'qué falta reponer', 'Papel y tinta azul.']
].map(([id,label,phrase,value]) => ({id,label,phrases:[phrase],read:()=>value}))
skills.push({id:'notes', label:'guardar una nota', phrases:['anota'],
  write:text => notes.push(text)})
const host = {
  sources: {
    agenda: () => 'Revisión a las 10.',
    tasks: () => 'Preparar dos paquetes.',
    sales: () => '400.40 pesos.',
    orders: () => 'Un pedido por entregar.'
  },
  confirm: async message => {
    if (!process.stdin.isTTY) return false
    const cli = require('node:readline/promises').createInterface({
      input:process.stdin, output:process.stdout
    })
    try { return (await cli.question(message + ' [sí/no] ')).trim() === 'sí' }
    finally {cli.close()}
  },
  saveReminder: text => notes.push(text)
}
const agent = createAgent({host, skills})
agent.run(process.argv.slice(2).join(' ') || 'mis clases y mi agenda y mis proyectos')
  .then(result => console.log('[Demo, sin persistencia] ' + result.message))
