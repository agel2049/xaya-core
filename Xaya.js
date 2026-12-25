// Scriptable on iPhone. Save XayaCore.js in the same scripts folder.
const core = importModule('XayaCore')
function summary(items) {
  if (!items.length) return 'Sin pendientes.'
  const names = items.slice(0, 3).map(item => item.title || 'Sin título')
  return names.join('. ') + (items.length > 3 ? '. Y ' + (items.length - 3) + ' más.' : '.')
}
const host = {
  sources: {
    agenda: async () => {
      const events = await CalendarEvent.today([])
      return summary(events.sort((a,b) => a.startDate - b.startDate))
    },
    tasks: async () => summary(await Reminder.allIncomplete([]))
  },
  confirm: async message => {
    const dialog = new Alert()
    dialog.title = 'Xaya'
    dialog.message = message
    dialog.addAction('Guardar')
    dialog.addCancelAction('Cancelar')
    return (await dialog.presentAlert()) === 0
  },
  saveReminder: async title => {
    const item = new Reminder()
    item.title = title
    await item.save()
  }
}
const agent = core.createAgent({host})
const result = await agent.run(args.shortcutParameter)
Script.setShortcutOutput(result.message)
Script.complete()
