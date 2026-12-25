// MIT • Xaya Core. Only host-supplied capabilities can access data.
'use strict'

const routes = [
  [/^(?:mi )?(?:resumen del dia|que tengo hoy|como va mi dia|resumen de hoy)$/, ['agenda', 'tasks']],
  [/^(?:mi )?(?:agenda|calendario|citas|eventos|que citas tengo)(?: de)?(?: hoy)?$/, ['agenda']],
  [/^(?:(?:mis|que) )?(?:pendientes|tareas|recordatorios)(?: tengo)?$/, ['tasks']],
  [/^(?:que (?:pedidos|entregas) tengo pendientes|entregas pendientes|que me falta entregar)$/, ['orders']],
  [/^(?:cuanto vendi hoy|ventas de hoy|mis ventas de hoy)$/, ['sales']]
]

function normalize(text) {
  return text.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/^[¿¡]+|[.!?]+$/g, '').replace(/\s+/g, ' ')
}

function plan(input) {
  if (typeof input !== 'string' || input.length > 300 || /[\x00-\x1f]/.test(input))
    return {kind:'help'}
  const text = normalize(input)
  for (const [pattern, keys] of routes) {
    if (pattern.test(text)) return {kind:'read', keys:keys.slice()}
  }
  const draft = input.trim().match(/^(?:recu[eé]rdame|crea un recordatorio(?: para)?)\s+(.+)$/i)
  if (draft && draft[1].trim().length <= 160)
    return {kind:'draft', title:draft[1].trim()}
  return {kind:'help'}
}

const labels = {agenda:'Agenda', tasks:'Recordatorios', orders:'Entregas', sales:'Ventas'}

async function ask(input, sources = {}) {
  const action = plan(input)
  if (action.kind === 'draft') return {
    ...action, message:'¿Creo el recordatorio sin fecha «' + action.title + '»?'
  }
  if (action.kind === 'help') return {
    ...action, message:'Prueba “qué tengo hoy”, “mis tareas” o “recuérdame llamar a Ana”.'
  }
  return readKeys(action, sources, new Map())
}

async function readKeys(action, sources, registry) {
  const messages = []
  for (const key of action.keys) {
    const skill = registry.get(key)
    const label = skill ? skill.label : labels[key]
    const read = skill ? skill.read : Object.prototype.hasOwnProperty.call(sources, key) && sources[key]
    if (typeof read !== 'function') {
      messages.push(label + ' sin conectar.')
      continue
    }
    try {
      const result = await read()
      if (typeof result !== 'string' || !result.trim()) throw Error()
      messages.push(label + '. ' + result.trim().slice(0, 500))
    } catch {
      messages.push('No pude consultar ' + label + '. Revisa los permisos y la conexión de esa app.')
    }
  }
  return { ...action, message:messages.join('\n') }
}

// The host supplies a trusted interactive prompt. Speech never confirms a write.
async function run(input, host = {}) {
  const result = await ask(input, host.sources)
  if (result.kind !== 'draft' || typeof host.confirm !== 'function' ||
      typeof host.saveReminder !== 'function') return result
  try {
    if (await host.confirm(result.message) !== true)
      return {kind:'cancelled', message:'Cancelado.'}
    await host.saveReminder(result.title)
    return {kind:'saved', message:'Recordatorio guardado.'}
  } catch {
    return {kind:'error', message:'No pude confirmar el guardado. Revisa Recordatorios antes de repetir.'}
  }
}

// Each application owns its registry. Only exact, unambiguous commands run.
function createAgent({skills = [], host = {}} = {}) {
  const queries = new Map()
  const actions = new Map()
  const sources = new Map()
  const reserved = new Set(Object.keys(labels))
  for (const skill of skills) {
    const {id, label, phrases, read, write} = skill
    const isRead = typeof read === 'function'
    if (!/^[a-z][a-z0-9_-]{0,39}$/i.test(id) || typeof id !== 'string' ||
        reserved.has(id) || !label?.trim() || !Array.isArray(phrases) ||
        !phrases.length || isRead === (typeof write === 'function'))
      throw Error('Conector inválido o repetido')
    reserved.add(id)
    sources.set(id, {label, read, write})
    for (const phrase of phrases) {
      const key = normalize(phrase)
      if (!key || key.includes(':') || queries.has(key) || actions.has(key) ||
          plan(key).kind !== 'help' || key === 'ayuda' || key.includes(' y ') ||
          /^(recuerdame|crea un recordatorio)\b/.test(key))
        throw Error('Frase inválida o repetida: ' + phrase)
      const index = isRead ? queries : actions
      index.set(key, id)
    }
  }

  function resolve(input) {
    const base = plan(input)
    if (base.kind !== 'help') return base
    if (typeof input !== 'string' || input.length > 300 || /[\x00-\x1f]/.test(input))
      return base
    const command = input.match(/^([^:]+):\s*(.+)$/)
    if (command) {
      const id = actions.get(normalize(command[1]))
      const value = command[2].trim()
      if (id && value && value.length <= 160) return {kind:'action', id, value}
      return base
    }
    const keys = new Set()
    for (const part of normalize(input).split(' y ')) {
      const query = plan(part)
      if (query.kind === 'read') query.keys.forEach(key => keys.add(key))
      else if (queries.has(part)) keys.add(queries.get(part))
      else return base
    }
    return keys.size && keys.size <= 5 ? {kind:'read', keys:[...keys]} : base
  }

  async function execute(input, allowWrite) {
    const op = resolve(input)
    if (op.kind === 'action') {
      const skill = sources.get(op.id)
      const message = '¿Confirmas ' + skill.label + ' con el texto «' + op.value + '»?'
      if (!allowWrite || typeof host.confirm !== 'function') return {...op, message}
      try {
        if (await host.confirm(message) !== true)
          return {kind:'cancelled', message:'Cancelado.'}
        await skill.write(op.value)
        return {kind:'saved', message:'Acción completada.'}
      } catch {
        return {kind:'error', message:'Verifica el resultado en la aplicación antes de repetir.'}
      }
    }
    if (op.kind === 'help') {
      const examples = [...queries.keys(), ...[...actions.keys()].map(k => k + ': texto')]
      return {...op, message:'Prueba “qué tengo hoy” o “recuérdame llamar a Ana”.' +
        (examples.length ? ' También puedes pedir ' + examples.join(', ') + '.' : '')}
    }
    if (op.kind === 'draft') return allowWrite ? run(input,host) : ask(input)
    return readKeys(op, host.sources || {}, sources)
  }
  return {plan:resolve, ask:input => execute(input,false), run:input => execute(input,true)}
}

module.exports = {plan, ask, run, createAgent}
