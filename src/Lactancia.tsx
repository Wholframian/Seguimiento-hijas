import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, HandHeart, ShieldCheck } from 'lucide-react'
import { api } from './api'
import {
  ELACTANCIA_HOME, isELactanciaUrl, LACT_LEVELS, LACT_ORDER, levelFromNum, refFromUrl, searchUrl, TERM_TYPES,
  type LactData, type LactLevel, type LactLink, type LactRef, type LactResult, type LactSuggestion,
} from './lactancia'
import type { Entry } from './types'
import type { Ctx } from './views'

function useConsults(ctx: Ctx) {
  const [list, setList] = useState<Entry[] | null>(null)
  useEffect(() => {
    let live = true
    api.listEntriesByKind(ctx.m.household.id, ctx.child.id, 'note')
      .then((r) => live && setList(r.filter((e) => e.data?.lactancia).reverse()))
      .catch(() => live && setList([]))
    return () => { live = false }
  }, [ctx.child.id, ctx.version])
  return list
}

function Level({ level }: { level?: LactLevel }) {
  if (!level || !LACT_LEVELS[level]) return <span className="lact-badge none">Sin nivel</span>
  const l = LACT_LEVELS[level]
  return <span className="lact-badge" style={{ ['--c' as any]: l.color }}>{l.label}</span>
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
const isGroup = (url: string) => /\/group\//.test(url)

/** Sugerencias de e-lactancia mientras se escribe (con una pequeña espera para no preguntar en cada tecla). */
function useSuggestions(q: string, paused: boolean) {
  const [list, setList] = useState<LactSuggestion[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    const t = q.trim()
    if (paused || t.length < 2) { setList(null); setErr(null); setLoading(false); return }
    let live = true
    setLoading(true)
    const h = setTimeout(() => {
      api.lactSuggest(t)
        .then((r) => { if (live) { setList(r); setErr(null) } })
        .catch((x) => { if (live) { setList(null); setErr(x.message) } })
        .finally(() => live && setLoading(false))
    }, 300)
    return () => { live = false; clearTimeout(h) }
  }, [q, paused])
  return { list, loading, err }
}

/** Últimas búsquedas en este dispositivo, para repetirlas con un toque. */
type Recent = { name: string; ref: LactRef }
const RECENT_KEY = 'lact-recent'
function loadRecent(): Recent[] {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]') } catch { return [] }
}
function pushRecent(r: Recent): Recent[] {
  const list = [r, ...loadRecent().filter((x) => norm(x.name) !== norm(r.name))].slice(0, 8)
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(list)) } catch { /* vacío */ }
  return list
}

function LinkList({ items, onOpen }: { items: LactLink[]; onOpen: (l: LactLink) => void }) {
  return <>{items.map((c) => (
    <button key={c.url} type="button" className="lact-comp" onClick={() => onOpen(c)}>
      <span>{c.name}</span><Level level={levelFromNum(c.level)} />
    </button>
  ))}</>
}

type Item = { name: string; type?: string; ref: LactRef }

export function Lactancia({ ctx }: { ctx: Ctx }) {
  const consults = useConsults(ctx)
  const [q, setQ] = useState('')
  // Pila de fichas abiertas (para volver atrás al abrir una alternativa o un componente).
  const [stack, setStack] = useState<Item[]>([])
  const [result, setResult] = useState<LactResult | null>(null)
  const [loadingTerm, setLoadingTerm] = useState(false)
  const [full, setFull] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [filter, setFilter] = useState('')
  const [recent, setRecent] = useState<Recent[]>(loadRecent)
  const [checks, setChecks] = useState<Record<string, string>>({})
  const input = useRef<HTMLInputElement>(null)
  const top = useRef<HTMLDivElement>(null)
  const current = stack[stack.length - 1]
  const sug = useSuggestions(q, !!current)

  const term = q.trim()

  const load = async (item: Item, mode: 'new' | 'push' | 'back', scroll = mode !== 'new') => {
    const next = mode === 'new' ? [item] : mode === 'push' ? [...stack, item] : stack.slice(0, -1)
    setStack(next); setQ(item.name); setResult(null); setErr(null); setSaved(false); setFull(false); setLoadingTerm(true)
    input.current?.blur()
    if (scroll) top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    try {
      const r = await api.lactTerm(item.ref)
      setResult(r)
      setRecent(pushRecent({ name: r.name || item.name, ref: item.ref }))
    } catch (x: any) { setErr(x.message) } finally { setLoadingTerm(false) }
  }

  const pick = (s: LactSuggestion) => load({ name: s.name, type: s.type, ref: { id: s.id, type: s.type } }, 'new')
  const openLink = (l: LactLink) => { const ref = refFromUrl(l.url); if (ref) load({ name: l.name, ref }, 'push'); else window.open(l.url, '_blank', 'noopener') }
  const back = () => { const prev = stack[stack.length - 2]; if (prev) load(prev, 'back') }

  const submit = () => {
    if (!sug.list?.length) return
    pick(sug.list.find((s) => norm(s.name) === norm(term)) ?? sug.list[0])
  }

  const reset = () => { setQ(''); setStack([]); setResult(null); setErr(null); setNote(''); setSaved(false); input.current?.focus() }

  const level = levelFromNum(result?.level)
  const alternatives = result?.alternatives ?? []
  const comment = result?.comment?.length ? result.comment : result?.summary ?? []
  const group = !!result && isGroup(result.url)

  const save = async () => {
    if (!current || !result) return
    setBusy(true); setErr(null)
    const lact: LactData = { product: result.name || current.name, level, url: isELactanciaUrl(result.url) ? result.url : undefined }
    try {
      await api.addEntry(ctx.m.household.id, {
        child_id: ctx.child.id, kind: 'note', started_at: new Date().toISOString(), ended_at: null,
        data: { lactancia: lact }, note: note.trim() || null,
      }, ctx.m.me)
      setSaved(true); setNote('')
      ctx.refresh()
    } catch (x: any) { setErr(x.message) } finally { setBusy(false) }
  }

  const remove = async (e: Entry) => {
    if (!confirm(`¿Borrar la consulta de «${e.data.lactancia.product}»?`)) return
    await api.deleteEntry(e.id); ctx.refresh()
  }

  /** Vuelve a leer la ficha de una consulta guardada y avisa si e-lactancia ha cambiado el nivel. */
  const recheck = async (e: Entry) => {
    const d = e.data.lactancia as LactData
    const ref = d.url ? refFromUrl(d.url) : null
    if (!ref) return
    setChecks((c) => ({ ...c, [e.id]: 'Comprobando…' }))
    try {
      const r = await api.lactTerm(ref)
      const now = levelFromNum(r.level)
      const checked_at = new Date().toISOString()
      if (now && now !== d.level) {
        await api.updateEntry(e.id, { data: { ...e.data, lactancia: { ...d, level: now, previous_level: d.level ?? null, checked_at } } })
        setChecks((c) => ({ ...c, [e.id]: `Ha cambiado: antes «${d.level ? LACT_LEVELS[d.level].label : 'sin nivel'}», ahora «${LACT_LEVELS[now].label}»` }))
      } else {
        await api.updateEntry(e.id, { data: { ...e.data, lactancia: { ...d, checked_at } } })
        setChecks((c) => ({ ...c, [e.id]: 'Sigue igual que en e-lactancia' }))
      }
      ctx.refresh()
    } catch (x: any) { setChecks((c) => ({ ...c, [e.id]: x.message })) }
  }

  const shown = useMemo(() => {
    const f = filter.trim().toLowerCase()
    return (consults ?? []).filter((e) => !f || String(e.data.lactancia.product).toLowerCase().includes(f))
  }, [consults, filter])

  return (
    <div className="view">
      <div className="card stack" ref={top}>
        <div className="card-head"><h3 className="with-ic"><span className="h-ic"><HandHeart size="1em" /></span>¿Es compatible con la lactancia?</h3></div>
        <p className="muted">Busca un medicamento, planta, enfermedad o producto. La respuesta viene de <b>e-lactancia.org</b>, la web de APILAM.</p>
        <form className="lact-search" onSubmit={(e) => { e.preventDefault(); submit() }}>
          <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setStack([]); setResult(null); setSaved(false); setErr(null) }} placeholder="Ibuprofeno, manzanilla…" enterKeyHint="search" autoComplete="off" />
          {current ? <button type="button" className="secondary" onClick={reset}>Nueva</button>
            : <button className="primary" disabled={!sug.list?.length}>Buscar</button>}
        </form>

        {!current && term.length < 2 && recent.length > 0 && <div className="stack lact-recent">
          <span className="field-label">Búsquedas recientes</span>
          <div className="chips">
            {recent.map((r) => <button key={r.name} type="button" className="chip" onClick={() => load({ name: r.name, ref: r.ref }, 'new')}>{r.name}</button>)}
          </div>
        </div>}

        {!current && term.length >= 2 && <div className="lact-sug">
          {sug.loading && !sug.list && <p className="muted small">Buscando…</p>}
          {sug.list && !sug.list.length && <p className="muted small">e-lactancia no tiene nada con ese nombre. Prueba con el principio activo (por ejemplo, «ibuprofeno» en vez de la marca).</p>}
          {sug.list?.map((s) => (
            <button key={s.type + s.id} type="button" className="lact-sug-item" onClick={() => pick(s)}>
              <span>{s.name}</span><small>{TERM_TYPES[s.type] ?? s.type}</small>
            </button>
          ))}
          {sug.err && <p className="error">{sug.err}. <a href={searchUrl(term)} target="_blank" rel="noopener noreferrer">Buscar en internet</a></p>}
        </div>}

        {current && <div className="stack lact-result">
          {stack.length > 1 && <button type="button" className="link lact-back" onClick={back}>← Volver a {stack[stack.length - 2].name}</button>}
          {loadingTerm && <div className="lact-skeleton"><span /><span /><span /></div>}
          {result && <>
            <div className="lact-result-head" style={{ ['--c' as any]: level ? LACT_LEVELS[level].color : '#888' }}>
              <b>{result.name || current.name}</b>
              {level ? <><span className="lact-level-big">{LACT_LEVELS[level].label}</span><small>{LACT_LEVELS[level].hint}</small></>
                : <small>{group ? 'Es un grupo: toca cada producto para ver su nivel.' : 'No se ha podido leer el nivel. Abre la ficha.'}</small>}
            </div>

            {level && level !== 'compatible' && alternatives.length > 0 && <div className="stack lact-components lact-alts">
              <span className="field-label with-ic"><ShieldCheck size="1em" /> Alternativas más seguras según e-lactancia</span>
              <div><LinkList items={alternatives} onOpen={openLink} /></div>
              <small className="muted">Consulta con tu médico o farmacéutico antes de cambiar un tratamiento.</small>
            </div>}

            {result.components.length > 0 && <div className="stack lact-components">
              <span className="field-label">{group ? `Productos del grupo (${result.components.length})` : 'Componentes'}</span>
              <div className={group ? 'lact-scroll' : ''}><LinkList items={result.components} onOpen={openLink} /></div>
            </div>}

            {comment.length > 0 && <>
              <div className={full ? 'lact-summary full' : 'lact-summary'}>{(full ? comment : comment.slice(0, 3)).map((p, i) => <p key={i}>{p}</p>)}</div>
              {(result.comment?.length ?? 0) > 1 && <button type="button" className="link lact-more" onClick={() => setFull(!full)}>{full ? 'Ver menos' : 'Leer el comentario completo'}</button>}
            </>}

            <a className="secondary lact-open" href={result.url} target="_blank" rel="noopener noreferrer">Ver ficha completa en e-lactancia ↗</a>
            {saved ? <p className="ok with-ic"><Check size="1em" /> Guardada en tus consultas</p> : <>
              <label>Notas (opcional)<textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Para qué era, dosis, quién lo recomendó…" /></label>
              <button className="primary" disabled={busy} onClick={save}>Guardar consulta</button>
            </>}
          </>}
          {err && <p className="error">{err}. <a href={searchUrl(current.name)} target="_blank" rel="noopener noreferrer">Buscar en internet</a></p>}
        </div>}

        {!current && term.length < 2 && <a className="link" href={ELACTANCIA_HOME} target="_blank" rel="noopener noreferrer">Abrir e-lactancia.org</a>}
      </div>

      <details className="card lact-levels">
        <summary><b>Qué significa cada nivel</b></summary>
        <div className="stack">
          {LACT_ORDER.map((k) => (
            <div key={k} className="lact-level-row"><Level level={k} /><span className="muted">{LACT_LEVELS[k].hint}</span></div>
          ))}
        </div>
      </details>

      <h3 className="section">Consultas guardadas</h3>
      {(consults?.length ?? 0) > 5 && <input className="lact-filter" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrar consultas…" />}
      <div className="timeline">
        {consults === null && <p className="empty">Cargando…</p>}
        {consults && !shown.length && <p className="empty">{consults.length ? 'Ninguna coincide.' : 'Todavía no has guardado ninguna consulta.'}</p>}
        {shown.map((e, i) => {
          const d = e.data.lactancia as LactData & { checked_at?: string }
          const ref = d.url ? refFromUrl(d.url) : null
          return (
            <div key={e.id} className="entry lact-item" style={{ ['--i' as any]: Math.min(i, 12) }}>
              <span className="time date">{new Date(e.started_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}<small>{new Date(e.started_at).getFullYear()}</small></span>
              <span className="entry-body">
                <b>{d.product}</b> <Level level={d.level} />
                {e.note && <span className="entry-note">{e.note}</span>}
                {checks[e.id] ? <small className={checks[e.id].startsWith('Ha cambiado') ? 'danger' : 'muted'}>{checks[e.id]}</small>
                  : d.checked_at && <small className="muted">Comprobada el {new Date(d.checked_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}</small>}
                <span className="lact-actions">
                  {ref ? <>
                    <button onClick={() => load({ name: d.product, ref }, 'new', true)}>Ver</button>
                    <button onClick={() => recheck(e)}>Comprobar de nuevo</button>
                  </> : <a href={searchUrl(d.product)} target="_blank" rel="noopener noreferrer">Buscar en internet</a>}
                  <button className="danger" onClick={() => remove(e)}>Borrar</button>
                </span>
              </span>
              {e.created_by_name && <span className="who">{e.created_by_name}</span>}
            </div>
          )
        })}
      </div>

      <p className="muted small lact-credit">
        Información de <a href={ELACTANCIA_HOME} target="_blank" rel="noopener noreferrer">e-lactancia.org</a> (APILAM), con licencia CC BY-NC-SA 4.0. Es orientativa y no sustituye la consulta con tu médico, matrona o farmacéutico. Revisa la ficha cada vez: se actualiza.
      </p>
    </div>
  )
}
