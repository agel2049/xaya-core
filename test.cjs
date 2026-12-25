const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {plan, ask, run} = require('./XayaCore')

for (const [query, keys] of [
  ['¿QUÉ tengo hoy?', ['agenda','tasks']], ['agenda', ['agenda']],
  ['Mis pendientes', ['tasks']], ['¿Cuánto vendí hoy?', ['sales']],
  ['¿Qué me falta entregar?', ['orders']]
]) test(query, () => assert.deepEqual(plan(query), {kind:'read', keys}))

test('unknown and compound requests do nothing', async () => {
  for (const input of [null, {}, 'borra todo', 'agenda y elimina tareas','x'.repeat(301),
    'recuérdame', 'recuérdame uno\ndos', 'sí', 'https://example.com']) {
    assert.equal((await run(input)).kind, 'help')
  }
})
test('a failing source does not leak error details or suppress another source', async () => {
  const {message} = await ask('resumen de hoy', {
    agenda: () => {throw Error('PRIVATE')}, tasks: () => 'Comprar papel.'
  })
  assert.match(message,/Comprar papel/)
  assert.doesNotMatch(message,/PRIVATE/)
})
test('unconnected sales never return a fictitious zero', async () => {
  assert.match((await ask('ventas de hoy')).message,/sin conectar/)
})
test('a write requires explicit confirmation', async () => {
  const saved = []
  const host = {saveReminder: title => saved.push(title)}
  const query = 'Recuérdame llamar a María'
  assert.equal((await run(query, host)).kind,'draft')
  for (const value of [false, 'sí', 1, undefined, true]) {
    await run(query, {...host, confirm: () => value})
  }
  assert.deepEqual(saved, ['llamar a María'])
})
test('no false success on write failure', async () => {
  const result = await run('recuérdame llamar', {
    confirm: () => true, saveReminder: () => {throw Error()}
  })
  assert.equal(result.kind, 'error')
})
test('Scriptable bridge with simulated device permissions and cancellation', async () => {
  const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor
  const bridge = new AsyncFunction('importModule','CalendarEvent','Reminder','Alert','args','Script',
    readFileSync('Xaya.js','utf8'))
  let output, saves = 0
  const invoke = shortcutParameter => bridge(() => require('./XayaCore'),
    {today: async () => [{title:'Reunión'}]},
    class {static async allIncomplete(){return [{title:'Llamar'}]} save(){saves++}},
    class {addAction(){} addCancelAction(){} presentAlert(){return -1}},
    {shortcutParameter}, {setShortcutOutput: s => output=s, complete(){}})
  await invoke('qué tengo hoy')
  assert.match(output,/Reunión.*\n.*Llamar/)
  await invoke('recuérdame salir')
  assert.equal(saves,0)
  assert.equal(output,'Cancelado.')
})

const {createAgent} = require('./XayaCore')
const books = {id:'books', label:'Biblioteca', phrases:['mis libros'], read:()=> 'Dos préstamos.'}
test('combines native and custom reads without duplicate calls',async()=>{
  let calls = 0
  const agent = createAgent({skills:[{...books,read:()=> String(++calls)}],
    host:{sources:{agenda:()=> 'Cita.'}}})
  const response = await agent.run('¿Mis libros y agenda y mis libros?')
  assert.equal(response.message,'Biblioteca. 1\nAgenda. Cita.')
  assert.equal(calls,1)
})
test('unknown fragments never trigger partial queries',async()=>{
  let calls = 0
  const agent = createAgent({skills:[{...books,read:()=> String(++calls)}]})
  assert.equal((await agent.run('mis libros y borra la agenda')).kind,'help')
  assert.equal(calls,0)
})
test('registries are isolated and reject conflicting capabilities',()=>{
  assert.equal(createAgent().plan('mis libros').kind,'help')
  for(const invalid of [{id:'agenda'}, {phrases:['MI AGENDA']}, {write:()=>{}}, {phrases:['']}])
    assert.throws(()=>createAgent({skills:[{...books,...invalid}]}))
  assert.throws(()=>createAgent({skills:[books,{...books,id:'other'}]}))
})
test('preview, refusal and approval of a plugin action',async()=>{
  const saved = []
  const skills = [{id:'note',label:'crear nota',phrases:['anota'],write:text=>saved.push(text)}]
  const query = 'Anota: Mañana a las 10:30'
  const host = {confirm:()=>true}
  const agent = createAgent({skills,host})
  assert.equal((await agent.ask(query)).kind,'action')
  await createAgent({skills}).run(query)
  await createAgent({skills,host:{confirm:()=>false}}).run(query)
  assert.deepEqual(saved,[])
  await agent.run(query)
  assert.deepEqual(saved,['Mañana a las 10:30'])
})
test('a failed connector preserves other results',async()=>{
  const skills = [books,{id:'bus',label:'Transporte',phrases:['mi ruta'],read:()=>{throw Error('PRIVATE')}}]
  const {message} = await createAgent({skills}).run('mi ruta y mis libros')
  assert.match(message,/Dos préstamos/)
  assert.doesNotMatch(message,/PRIVATE/)
})
