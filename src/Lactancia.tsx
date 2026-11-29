import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from './api'
import { ELACTANCIA_HOME, isELactanciaUrl, LACT_LEVELS, LACT_ORDER, levelFromNum, searchUrl, TERM_TYPES, type LactData, type LactLevel, type LactResult, type LactSuggestion } from './lactancia'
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

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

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

export function Lactancia({ ctx }: { ctx: Ctx }) {
  const consults = useConsults(ctx)
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<LactSuggestion | null>(null)
  const [result, setResult] = useState<LactResult | null>(null)
  const [loadingTerm, setLoadingTerm] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [filter, setFilter] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const sug = useSuggestions(q, !!picked)

  const term = q.trim()

  const pick = async (s: LactSuggestion) => {
    setPicked(s); setQ(s.name); setResult(null); setErr(null); setSaved(false); setLoadingTerm(true)
    input.current?.blur()
    try { setResult(await api.lactTerm(s.id, s.type)) }
    catch (x: any) { setErr(x.message) }
    finally { setLoadingTerm(false) }
  }

  const submit = () => {
    if (!sug.list?.length) return
    pick(sug.list.find((s) => norm(s.name) === norm(term)) ?? sug.list[0])
  }

  const reset = () => { setQ(''); setPicked(null); setResult(null); setErr(null); setNote(''); setSaved(false); input.current?.focus() }

  const level = levelFromNum(result?.level)

  const save = async () => {
    if (!picked || !result) return
    setBusy(true); setErr(null)
    const lact: LactData = { product: result.name || picked.name, level, url: isELactanciaUrl(result.url) ? result.url : undefined }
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

  const shown = useMemo(() => {
    const f = filter.trim().toLowerCase()
    return (consults ?? []).filter((e) => !f || String(e.data.lactancia.product).toLowerCase().includes(f))
  }, [consults, filter])

  return (
    <div className="view">
      <div className="card stack">
        <div className="card-head"><h3>🤱 ¿Es compatible con la lactancia?</h3></div>
        <p className="muted">Busca un medicamento, planta, enfermedad o producto. La respuesta viene de <b>e-lactancia.org</b>, la web de APILAM.</p>
        <form className="lact-search" onSubmit={(e) => { e.preventDefault(); submit() }}>
          <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setPicked(null); setResult(null); setSaved(false); setErr(null) }} placeholder="Ibuprofeno, manzanilla…" enterKeyHint="search" autoComplete="off" />
          {picked ? <button type="button" className="secondary" onClick={reset}>Nueva</button>
            : <button className="primary" disabled={!sug.list?.length}>Buscar</button>}
        </form>

        {!picked && term.length >= 2 && <div className="lact-sug">
          {sug.loading && !sug.list && <p className="muted small">Buscando…</p>}
          {sug.list && !sug.list.length && <p className="muted small">e-lactancia no tiene nada con ese nombre. Prueba con el principio activo (por ejemplo, «ibuprofeno» en vez de la marca).</p>}
          {sug.list?.map((s) => (
            <button key={s.type + s.id} type="button" className="lact-sug-item" onClick={() => pick(s)}>
              <span>{s.name}</span><small>{TERM_TYPES[s.type] ?? s.type}</small>
            </button>
          ))}
          {sug.err && <p className="error">{sug.err}. <a href={searchUrl(term)} target="_blank" rel="noopener noreferrer">Buscar en internet</a></p>}
        </div>}

        {picked && <div className="stack lact-result">
          {loadingTerm && <p className="muted">Consultando e-lactancia…</p>}
          {result && <>
            <div className="lact-result-head" style={{ ['--c' as any]: level ? LACT_LEVELS[level].color : '#888' }}>
              <b>{result.name || picked.name}</b>
              {level ? <><span className="lact-level-big">{LACT_LEVELS[level].label}</span><small>{LACT_LEVELS[level].hint}</small></>
                : <small>{picked.type === 'grupo' ? 'Es un grupo de productos: abre la ficha para ver cada uno.' : 'No se ha podido leer el nivel. Abre la ficha.'}</small>}
            </div>
            {result.components.length > 0 && <div className="stack lact-components">
              <span className="field-label">Componentes</span>
              {result.components.map((c) => (
                <a key={c.url} href={c.url} target="_blank" rel="noopener noreferrer" className="lact-comp"><span>{c.name}</span><Level level={levelFromNum(c.level)} /></a>
              ))}
            </div>}
            {result.summary.length > 0 && <div className="lact-summary">{result.summary.map((p, i) => <p key={i}>{p}</p>)}</div>}
            <a className="secondary lact-open" href={result.url} target="_blank" rel="noopener noreferrer">Ver ficha completa en e-lactancia ↗</a>
            {saved ? <p className="ok">✓ Guardada en tus consultas</p> : <>
              <label>Notas (opcional)<textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Para qué era, dosis, quién lo recomendó…" /></label>
              <button className="primary" disabled={busy} onClick={save}>Guardar consulta</button>
            </>}
          </>}
          {err && <p className="error">{err}. <a href={searchUrl(picked.name)} target="_blank" rel="noopener noreferrer">Buscar en internet</a></p>}
        </div>}

        {!picked && term.length < 2 && <a className="link" href={ELACTANCIA_HOME} target="_blank" rel="noopener noreferrer">Abrir e-lactancia.org</a>}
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
          const d = e.data.lactancia as LactData
          const link = d.url && isELactanciaUrl(d.url) ? d.url : searchUrl(d.product)
          return (
            <div key={e.id} className="entry lact-item" style={{ ['--i' as any]: Math.min(i, 12) }}>
              <span className="time date">{new Date(e.started_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}<small>{new Date(e.started_at).getFullYear()}</small></span>
              <span className="entry-body">
                <b>{d.product}</b> <Level level={d.level} />
                {e.note && <span className="entry-note">{e.note}</span>}
                <span className="lact-actions">
                  <a href={link} target="_blank" rel="noopener noreferrer">{d.url ? 'Ver ficha' : 'Buscar en internet'}</a>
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
