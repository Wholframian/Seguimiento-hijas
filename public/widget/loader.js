// Malen · widget para iPhone (Scriptable)
// Descarga la última versión del widget y la guarda para cuando no haya conexión.
const SRC = 'https://wholframian.github.io/Seguimiento-hijas/widget/malen-widget.js'
const fm = FileManager.local()
const path = fm.joinPath(fm.documentsDirectory(), 'malen-widget-code.js')
try {
  const r = new Request(SRC + '?t=' + Date.now())
  r.timeoutInterval = 10
  const code = await r.loadString()
  if (r.response.statusCode === 200 && code.includes('module.exports')) fm.writeString(path, code)
} catch (e) {}
if (!fm.fileExists(path)) {
  const w = new ListWidget()
  w.addText('Malen: sin conexión. Vuelve a intentarlo en un momento.')
  Script.setWidget(w)
  Script.complete()
} else {
  await importModule(path)()
}
