// Widget de Malen para iPhone (app Scriptable).
// Muestra la última toma, el último pañal y si está dormida o despierta, con los datos
// que apuntáis en la app. Se actualiza solo; al tocarlo abre la app.
//
// Este archivo lo descarga y ejecuta el script «Malen» de Scriptable (ver loader.js),
// así los arreglos llegan solos sin volver a copiar nada.
// Instalación: https://wholframian.github.io/Seguimiento-hijas/widget/
// Parámetro del widget (opcional): el nombre de la hija que quieres ver,
// o «agenda» para el calendario del mes con las citas médicas y vacunas.

const APP_URL = 'https://wholframian.github.io/Seguimiento-hijas/'
const SB_URL = 'https://btobnuevlwnzrlgsspms.supabase.co'
const SB_KEY = 'sb_publishable_qaRNFjm8jJVIDnldM1ZFCQ_rewawtKL'
const KC = 'malen-widget-session'

const FEED_TYPES = { breast_left: 'Pecho izq.', breast_right: 'Pecho der.', bottle: 'Biberón', solid: 'Sólidos' }
const DIAPER_TYPES = { pee: 'Pis', poo: 'Caca', both: 'Pis y caca', dry: 'Seco' }
const C = {
  feed: new Color('#ec8f4f'),
  sleep: new Color('#6f7fd8'),
  diaper: new Color('#5ea67b'),
  text: Color.dynamic(new Color('#1f2430'), new Color('#f2f3f7')),
  sub: Color.dynamic(new Color('#6b7280'), new Color('#a0a6b4')),
  bg: Color.dynamic(new Color('#ffffff'), new Color('#1c1d22')),
  accent: new Color('#e07a5f'),
}

// ---------- Sesión de Supabase (se guarda en el llavero del iPhone) ----------

async function auth(body, grant) {
  const r = new Request(`${SB_URL}/auth/v1/token?grant_type=${grant}`)
  r.method = 'POST'
  r.headers = { apikey: SB_KEY, 'Content-Type': 'application/json' }
  r.body = JSON.stringify(body)
  const j = await r.loadJSON()
  if (!j.access_token) {
    const e = new Error(j.error_description || j.msg || 'No se pudo iniciar sesión')
    e.rejected = true // Supabase ha dicho que no (no es un fallo de conexión)
    throw e
  }
  const s = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000 }
  Keychain.set(KC, JSON.stringify(s))
  return s
}

async function askLogin() {
  const a = new Alert()
  a.title = 'Entrar en Malen'
  a.message = 'Usa el mismo correo y contraseña que en la app. Solo se guarda la sesión en este iPhone.'
  a.addTextField('Correo')
  a.addSecureTextField('Contraseña')
  a.addAction('Entrar')
  a.addCancelAction('Cancelar')
  if ((await a.presentAlert()) === -1) return null
  return auth({ email: a.textFieldValue(0).trim(), password: a.textFieldValue(1) }, 'password')
}

async function session() {
  if (!Keychain.contains(KC)) return null
  let s = JSON.parse(Keychain.get(KC))
  if (Date.now() > s.expires_at - 60000) {
    try { s = await auth({ refresh_token: s.refresh_token }, 'refresh_token') }
    catch (e) {
      if (e.rejected) { Keychain.remove(KC); return null }
      throw e // sin conexión: se vuelve a intentar en la próxima actualización
    }
  }
  return s
}

async function rest(s, path) {
  const r = new Request(`${SB_URL}/rest/v1/${path}`)
  r.headers = { apikey: SB_KEY, Authorization: `Bearer ${s.access_token}` }
  const j = await r.loadJSON()
  if (r.response.statusCode >= 400) throw new Error(j.message || `Error ${r.response.statusCode}`)
  return j
}

// ---------- Datos ----------

async function load(s, wanted) {
  const kids = await rest(s, 'children?select=id,name,birth_date&order=created_at.asc')
  if (!kids.length) throw new Error('Aún no hay ninguna hija en la app')
  const w = (wanted || '').trim().toLowerCase()
  const kid = kids.find((k) => k.name.toLowerCase() === w) || kids.find((k) => w && k.name.toLowerCase().startsWith(w)) || kids[0]
  const since = new Date(Date.now() - 36 * 3600000).toISOString()
  const entries = await rest(s, `entries?select=kind,started_at,ended_at,data&child_id=eq.${kid.id}` +
    `&kind=in.(feed,sleep,diaper)&started_at=gte.${encodeURIComponent(since)}&order=started_at.desc&limit=300`)
  const midnight = new Date(); midnight.setHours(0, 0, 0, 0)
  const today = entries.filter((e) => new Date(e.started_at) >= midnight)
  const feed = entries.find((e) => e.kind === 'feed')
  const breast = entries.find((e) => e.kind === 'feed' && String(e.data?.type).startsWith('breast'))
  const sleep = entries.find((e) => e.kind === 'sleep')
  let sleepMin = 0
  for (const e of entries) {
    if (e.kind !== 'sleep') continue
    const a = Math.max(new Date(e.started_at).getTime(), midnight.getTime())
    const b = e.ended_at ? new Date(e.ended_at).getTime() : Date.now()
    if (b > a) sleepMin += (b - a) / 60000
  }
  return {
    name: kid.name,
    feed,
    nextSide: breast ? (breast.data.type === 'breast_left' ? 'derecho' : 'izquierdo') : null,
    diaper: entries.find((e) => e.kind === 'diaper'),
    sleep,
    feeds: today.filter((e) => e.kind === 'feed').length,
    diapers: today.filter((e) => e.kind === 'diaper').length,
    poos: today.filter((e) => e.kind === 'diaper' && (e.data?.type === 'poo' || e.data?.type === 'both')).length,
    sleepMin: Math.round(sleepMin),
  }
}

// ---------- Textos ----------

function ago(iso) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (m < 1) return 'ahora'
  if (m < 60) return `hace ${m} min`
  const h = Math.floor(m / 60), r = m % 60
  return r ? `hace ${h} h ${r} min` : `hace ${h} h`
}
const dur = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`)
const hhmm = (iso) => { const d = new Date(iso); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}` }

function feedLine(d) {
  if (!d.feed) return { main: 'Sin tomas', sub: '' }
  if (!d.feed.ended_at && String(d.feed.data?.type).startsWith('breast'))
    return { main: 'Tomando ahora', sub: `${FEED_TYPES[d.feed.data.type]} · desde ${hhmm(d.feed.started_at)}` }
  const t = FEED_TYPES[d.feed.data?.type] || 'Toma'
  const ml = d.feed.data?.amount_ml ? ` ${d.feed.data.amount_ml} ml` : ''
  return { main: ago(d.feed.started_at), sub: `${t}${ml} · ${hhmm(d.feed.started_at)}` }
}
function sleepLine(d) {
  if (!d.sleep) return { main: 'Sin sueños', sub: '' }
  if (!d.sleep.ended_at) return { main: 'Durmiendo', sub: `desde ${hhmm(d.sleep.started_at)}` }
  return { main: `Despierta ${ago(d.sleep.ended_at).replace('hace ', '')}`, sub: `desde ${hhmm(d.sleep.ended_at)}` }
}
function diaperLine(d) {
  if (!d.diaper) return { main: 'Sin pañales', sub: '' }
  return { main: ago(d.diaper.started_at), sub: `${DIAPER_TYPES[d.diaper.data?.type] || 'Pañal'} · ${hhmm(d.diaper.started_at)}` }
}

// ---------- Dibujo ----------

function row(w, icon, color, line, small) {
  const s = w.addStack()
  s.layoutHorizontally()
  s.centerAlignContent()
  const dot = s.addStack()
  dot.size = new Size(small ? 22 : 26, small ? 22 : 26)
  dot.cornerRadius = small ? 11 : 13
  dot.backgroundColor = new Color(color.hex, 0.18)
  dot.centerAlignContent()
  const i = dot.addText(icon)
  i.font = Font.systemFont(small ? 11 : 13)
  s.addSpacer(6)
  const col = s.addStack()
  col.layoutVertically()
  const a = col.addText(line.main)
  a.font = Font.semiboldSystemFont(small ? 12 : 14)
  a.textColor = C.text
  a.lineLimit = 1
  a.minimumScaleFactor = 0.7
  if (line.sub) {
    const b = col.addText(line.sub)
    b.font = Font.systemFont(small ? 10 : 11)
    b.textColor = C.sub
    b.lineLimit = 1
    b.minimumScaleFactor = 0.7
  }
}

function header(w, text, small) {
  const t = w.addText(text)
  t.font = Font.boldSystemFont(small ? 13 : 15)
  t.textColor = C.accent
  t.lineLimit = 1
}

function message(w, title, body) {
  header(w, title, true)
  w.addSpacer(4)
  const t = w.addText(body)
  t.font = Font.systemFont(12)
  t.textColor = C.sub
  t.minimumScaleFactor = 0.6
}

function build(d, family) {
  const w = new ListWidget()
  w.url = APP_URL
  w.refreshAfterDate = new Date(Date.now() + 10 * 60000)
  if (family === 'accessoryInline') {
    const f = feedLine(d)
    w.addText(d.sleep && !d.sleep.ended_at ? `🌙 Durmiendo · 🍼 ${f.main}` : `🍼 ${f.main}`)
    return w
  }
  if (family === 'accessoryCircular') {
    const s = w.addStack(); s.layoutVertically(); s.centerAlignContent()
    const a = s.addText('🍼'); a.font = Font.systemFont(14); a.centerAlignText()
    const m = d.feed ? Math.round((Date.now() - new Date(d.feed.started_at).getTime()) / 60000) : null
    const b = s.addText(m == null ? '–' : m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`)
    b.font = Font.boldSystemFont(13); b.centerAlignText(); b.minimumScaleFactor = 0.6
    return w
  }
  if (family === 'accessoryRectangular') {
    const lines = [`🍼 ${feedLine(d).main}`, `🌙 ${sleepLine(d).main}`, `💧 ${diaperLine(d).main}`]
    for (const l of lines) { const t = w.addText(l); t.font = Font.systemFont(13); t.lineLimit = 1; t.minimumScaleFactor = 0.7 }
    return w
  }

  w.backgroundColor = C.bg
  const small = family === 'small'
  w.setPadding(small ? 12 : 14, 14, small ? 12 : 14, 14)
  header(w, d.name, small)
  w.addSpacer(small ? 6 : 8)
  row(w, '🍼', C.feed, feedLine(d), small)
  w.addSpacer(small ? 5 : 7)
  row(w, '🌙', C.sleep, sleepLine(d), small)
  w.addSpacer(small ? 5 : 7)
  row(w, '💧', C.diaper, diaperLine(d), small)
  if (!small) {
    w.addSpacer()
    const n = (x, one, many) => `${x} ${x === 1 ? one : many}`
    const parts = [`Hoy: ${n(d.feeds, 'toma', 'tomas')}`, `${n(d.diapers, 'pañal', 'pañales')} (${n(d.poos, 'caca', 'cacas')})`, `${dur(d.sleepMin)} de sueño`]
    if (d.nextSide) parts.push(`próximo pecho: ${d.nextSide}`)
    const t = w.addText(parts.join(' · '))
    t.font = Font.systemFont(11)
    t.textColor = C.sub
    t.lineLimit = 2
    t.minimumScaleFactor = 0.7
  } else {
    w.addSpacer()
  }
  return w
}

// ---------- Agenda del mes (parámetro del widget: «agenda», o «agenda Malen») ----------
// Muestra el calendario del mes con las citas médicas y vacunas apuntadas en la app
// (Añadir → Salud → Cita médica o Vacuna, con la fecha de la cita) y las próximas.

const AG = { doctor: new Color('#d9507a'), vaccine: new Color('#2a9d8f') }
const AG_LABEL = { doctor: 'Cita', vaccine: 'Vacuna' }
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DSEM = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1)

async function loadAgenda(s, wanted) {
  const kids = await rest(s, 'children?select=id,name&order=created_at.asc')
  const w = (wanted || '').trim().toLowerCase()
  const kid = w ? kids.find((k) => k.name.toLowerCase() === w) || kids.find((k) => k.name.toLowerCase().startsWith(w)) : null
  const now = new Date()
  const from = new Date(now.getFullYear(), now.getMonth(), 1)
  const to = new Date(now.getFullYear(), now.getMonth() + 4, 1)
  const rows = await rest(s, 'entries?select=child_id,started_at,data&kind=eq.health&data->>type=in.(doctor,vaccine)' +
    (kid ? `&child_id=eq.${kid.id}` : '') +
    `&started_at=gte.${encodeURIComponent(from.toISOString())}&started_at=lt.${encodeURIComponent(to.toISOString())}&order=started_at.asc&limit=200`)
  const names = Object.fromEntries(kids.map((k) => [k.id, k.name]))
  const events = rows.map((e) => ({ date: new Date(e.started_at), type: e.data.type, title: e.data.title || '', child: names[e.child_id] }))
  const today = new Date(); today.setHours(0, 0, 0, 0)
  return { events, upcoming: events.filter((e) => e.date >= today), showChild: !kid && kids.length > 1, title: kid ? kid.name : '' }
}

function eventText(e, showChild) {
  const d = e.date
  const when = `${DSEM[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}`
  const hour = d.getHours() || d.getMinutes() ? ` · ${hhmm(d.toISOString())}` : ''
  const what = e.title || AG_LABEL[e.type]
  return { when: when + hour, what: showChild && e.child ? `${what} · ${e.child}` : what }
}

function monthGrid(parent, ag, cw, ch, fs) {
  const now = new Date()
  const y = now.getFullYear(), m = now.getMonth()
  const byDay = {}
  for (const e of ag.events) if (e.date.getMonth() === m && e.date.getFullYear() === y) (byDay[e.date.getDate()] ||= new Set()).add(e.type)
  const g = parent.addStack()
  g.layoutVertically()
  const head = g.addStack()
  for (const l of ['L', 'M', 'X', 'J', 'V', 'S', 'D']) {
    const c = head.addStack(); c.size = new Size(cw, fs + 4); c.centerAlignContent()
    const t = c.addText(l); t.font = Font.semiboldSystemFont(fs - 2); t.textColor = C.sub
  }
  const offset = (new Date(y, m, 1).getDay() + 6) % 7
  const days = new Date(y, m + 1, 0).getDate()
  let day = 1 - offset
  while (day <= days) {
    const r = g.addStack()
    for (let i = 0; i < 7; i++, day++) {
      const c = r.addStack(); c.size = new Size(cw, ch); c.layoutVertically(); c.centerAlignContent()
      if (day < 1 || day > days) continue
      c.addSpacer()
      const ph = fs + (fs < 12 ? 4 : 6)
      const n = c.addStack(); n.size = new Size(Math.min(cw, ph + 8), ph); n.centerAlignContent(); n.cornerRadius = ph / 2
      const isToday = day === now.getDate()
      if (isToday) n.backgroundColor = C.accent
      const t = n.addText(String(day))
      t.font = isToday || byDay[day] ? Font.boldSystemFont(fs) : Font.systemFont(fs)
      t.textColor = isToday ? Color.white() : day < now.getDate() ? C.sub : C.text
      const dots = c.addStack(); dots.size = new Size(cw, 4); dots.centerAlignContent(); dots.spacing = 2
      for (const k of byDay[day] || []) { const d = dots.addStack(); d.size = new Size(4, 4); d.cornerRadius = 2; d.backgroundColor = AG[k] }
      c.addSpacer()
    }
  }
}

function eventList(parent, ag, max, fs) {
  if (!ag.upcoming.length) {
    const t = parent.addText('Sin citas próximas. Apúntalas en la app: Añadir → Salud → Cita médica o Vacuna, con su fecha.'); t.font = Font.systemFont(fs - 1); t.textColor = C.sub; t.minimumScaleFactor = 0.7
    return
  }
  ag.upcoming.slice(0, max).forEach((e, i) => {
    if (i) parent.addSpacer(4)
    const r = parent.addStack(); r.centerAlignContent()
    const bar = r.addStack(); bar.size = new Size(3, fs * 2 + 4); bar.cornerRadius = 1.5; bar.backgroundColor = AG[e.type]
    r.addSpacer(6)
    const col = r.addStack(); col.layoutVertically()
    const x = eventText(e, ag.showChild)
    const a = col.addText(x.what); a.font = Font.semiboldSystemFont(fs); a.textColor = C.text; a.lineLimit = 1; a.minimumScaleFactor = 0.7
    const b = col.addText(x.when); b.font = Font.systemFont(fs - 2); b.textColor = C.sub; b.lineLimit = 1
  })
}

function buildAgenda(ag, family) {
  const w = new ListWidget()
  w.url = APP_URL
  w.refreshAfterDate = new Date(Date.now() + 60 * 60000)
  const now = new Date()
  const month = `${cap(MESES[now.getMonth()])}${ag.title ? ` · ${ag.title}` : ''}`
  const next = ag.upcoming[0]
  if (family === 'accessoryInline') { w.addText(next ? `📅 ${eventText(next, ag.showChild).what}, ${eventText(next).when}` : '📅 Sin citas'); return w }
  if (family === 'accessoryCircular') {
    const s = w.addStack(); s.layoutVertically(); s.centerAlignContent()
    const a = s.addText(next ? DSEM[next.date.getDay()] : '📅'); a.font = Font.systemFont(11); a.centerAlignText()
    const b = s.addText(next ? String(next.date.getDate()) : '–'); b.font = Font.boldSystemFont(18); b.centerAlignText()
    return w
  }
  if (family === 'accessoryRectangular') {
    const h = w.addText('📅 Próxima cita'); h.font = Font.semiboldSystemFont(12)
    if (!next) { w.addText('Ninguna').font = Font.systemFont(13); return w }
    const x = eventText(next, ag.showChild)
    const a = w.addText(x.what); a.font = Font.boldSystemFont(14); a.lineLimit = 1; a.minimumScaleFactor = 0.7
    const b = w.addText(x.when); b.font = Font.systemFont(12); b.lineLimit = 1
    return w
  }
  w.backgroundColor = C.bg
  if (family === 'small') {
    w.setPadding(12, 12, 12, 12)
    header(w, month, true)
    w.addSpacer(6)
    eventList(w, ag, 3, 12)
    w.addSpacer()
    return w
  }
  if (family === 'medium') {
    w.setPadding(10, 12, 10, 14)
    const row = w.addStack()
    const left = row.addStack(); left.layoutVertically()
    header(left, cap(MESES[now.getMonth()]), true)
    left.addSpacer(2)
    monthGrid(left, ag, 21, 18, 10)
    row.addSpacer(12)
    const right = row.addStack(); right.layoutVertically()
    right.addSpacer(2)
    const t = right.addText('Próximas'); t.font = Font.semiboldSystemFont(12); t.textColor = C.sub
    right.addSpacer(6)
    eventList(right, ag, 3, 12)
    right.addSpacer()
    return w
  }
  // Grande (y extra grande en iPad)
  w.setPadding(14, 14, 14, 14)
  header(w, `${month} ${now.getFullYear()}`, false)
  w.addSpacer(6)
  monthGrid(w, ag, 44, 31, 14)
  w.addSpacer(10)
  eventList(w, ag, 3, 13)
  w.addSpacer()
  return w
}

// ---------- Arranque ----------

function errorWidget(text) {
  const w = new ListWidget()
  w.backgroundColor = C.bg
  w.url = APP_URL
  w.refreshAfterDate = new Date(Date.now() + 5 * 60000)
  message(w, 'Malen', text)
  return w
}

async function main() {
  const family = config.widgetFamily || 'medium'
  let s
  try { s = await session() }
  catch (e) {
    if (config.runsInWidget) { Script.setWidget(errorWidget('Sin conexión. Se actualizará en unos minutos.')); Script.complete(); return }
    throw e
  }
  if (!config.runsInWidget) {
    if (s) {
      const a = new Alert()
      a.title = 'Widget de Malen'
      a.addAction('Ver el widget')
      a.addDestructiveAction('Cerrar sesión')
      a.addCancelAction('Salir')
      const i = await a.presentSheet()
      if (i === 1) { Keychain.remove(KC); s = null }
      if (i !== 0) { Script.complete(); return }
    }
    while (!s) {
      try {
        s = await askLogin()
        if (!s) { Script.complete(); return }
      } catch (e) {
        const a = new Alert()
        a.title = 'No se pudo entrar'
        a.message = e.message === 'Invalid login credentials' ? 'Correo o contraseña incorrectos.' : e.message
        a.addAction('Probar otra vez')
        a.addCancelAction('Salir')
        if ((await a.presentAlert()) === -1) { Script.complete(); return }
      }
    }
  }
  let w
  if (!s) w = errorWidget('Abre Scriptable y toca el script «Malen» una vez para entrar con tu cuenta.')
  else {
    const param = String(args.widgetParameter || '')
    const agenda = /agenda|calendario|citas/i.test(param)
    const who = param.replace(/agenda|calendario|citas/ig, '').trim()
    try { w = agenda ? buildAgenda(await loadAgenda(s, who), family) : build(await load(s, who), family) }
    catch (e) { w = errorWidget(`No se pudo cargar: ${e.message}`) }
  }
  if (config.runsInWidget) Script.setWidget(w)
  else await w.presentMedium()
  Script.complete()
}

module.exports = main
