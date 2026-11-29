import { useEffect, useMemo, useState } from 'react'
import { api } from './api'
import { ELACTANCIA_HOME, isELactanciaUrl, LACT_LEVELS, LACT_ORDER, searchUrl, type LactData, type LactLevel } from './lactancia'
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

export function Lactancia({ ctx }: { ctx: Ctx }) {
  const consults = useConsults(ctx)
  const [q, setQ] = useState('')
  const [level, setLevel] = useState<LactLevel | undefined>()
  const [url, setUrl] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [filter, setFilter] = useState('')

  const term = q.trim()
  const open = (u: string) => window.open(u, '_blank', 'noopener')
  const urlOk = !url.trim() || isELactanciaUrl(url.trim())

  const save = async () => {
    if (!term) return
    if (!urlOk) { setErr('El enlace tiene que ser de e-lactancia.org'); return }
    setBusy(true); setErr(null)
    const lact: LactData = { product: term, level, url: url.trim() || undefined }
    try {
      await api.addEntry(ctx.m.household.id, {
        child_id: ctx.child.id, kind: 'note', started_at: new Date().toISOString(), ended_at: null,
        data: { lactancia: lact }, note: note.trim() || null,
      }, ctx.m.me)
      setQ(''); setLevel(undefined); setUrl(''); setNote('')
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
        <p className="muted">Busca un medicamento, planta, enfermedad o producto en <b>e-lactancia.org</b>, la web de APILAM.</p>
        <form className="lact-search" onSubmit={(e) => { e.preventDefault(); if (term) open(searchUrl(term)) }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ibuprofeno, manzanilla…" enterKeyHint="search" />
          <button className="primary" disabled={!term}>Buscar</button>
        </form>
        <button className="link" onClick={() => open(ELACTANCIA_HOME)}>Abrir e-lactancia.org y buscar allí</button>

        {term && <div className="stack lact-save">
          <span className="field-label">¿Qué nivel de riesgo indica la ficha de «{term}»?</span>
          <div className="chips">
            {LACT_ORDER.map((k) => (
              <button type="button" key={k} className={level === k ? 'chip on' : 'chip'} style={level === k ? { background: LACT_LEVELS[k].color } : undefined} onClick={() => setLevel(level === k ? undefined : k)}>
                <span className="swatch" style={{ background: LACT_LEVELS[k].color }} />{LACT_LEVELS[k].label}
              </button>
            ))}
          </div>
          {level && <small className="muted">{LACT_LEVELS[level].hint}</small>}
          <label>Enlace a la ficha (opcional)<input inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.e-lactancia.org/breastfeeding/…" /></label>
          {!urlOk && <small className="danger">Pega un enlace de e-lactancia.org</small>}
          <label>Notas<textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Para qué era, dosis, quién lo recomendó…" /></label>
          {err && <p className="error">{err}</p>}
          <button className="primary" disabled={busy || !urlOk} onClick={save}>Guardar consulta</button>
        </div>}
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
                  <a href={link} target="_blank" rel="noopener noreferrer">{d.url ? 'Ver ficha' : 'Buscar de nuevo'}</a>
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
