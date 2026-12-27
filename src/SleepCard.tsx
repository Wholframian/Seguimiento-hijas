import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { api } from './api'
import { KINDS } from './kinds'
import { remember } from './quick'
import {
  DAY_TIPS, eveningStart, hourText, median, realWindows, ROUTINE_MIN, ROUTINE_TIPS, routineDone, routineFor,
  SAFE_SLEEP, SLEEP_SOURCES, sleepStageFor, TIRED_SIGNS, windowState, type RoutineStep, type SleepStage,
} from './sleep'
import type { Entry } from './types'
import { fmtTime } from './util'
import { ageInMonths } from './who'
import type { Ctx } from './views'

/** «1 h 05» o «45 min». */
function hm(min: number) {
  min = Math.max(0, Math.round(min))
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60), m = min % 60
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`
}

/** Registros de los últimos 7 días, para calcular su ritmo y la rutina de esta noche. */
function useWeek(ctx: Ctx) {
  const [list, setList] = useState<Entry[] | null>(null)
  useEffect(() => {
    let live = true
    const to = new Date(Date.now() + 86400000), from = new Date(Date.now() - 7 * 86400000)
    api.listEntries(ctx.m.household.id, from, to).then((r) => live && setList(r.filter((e) => e.child_id === ctx.child.id))).catch(() => {})
    return () => { live = false }
  }, [ctx.m.household.id, ctx.child.id, ctx.version])
  return list
}

export function SleepCards({ ctx }: { ctx: Ctx }) {
  const week = useWeek(ctx)
  const months = ageInMonths(ctx.child.birth_date)
  const stage = sleepStageFor(months)
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(t) }, [])
  if (!week) return null
  const now = new Date()
  const evening = eveningStart(now)
  const done = routineDone(week, evening)
  const st = stage ? windowState(week, stage, now) : null
  const h = now.getHours()
  const showRoutine = done.size > 0 || (st?.kind === 'awake' && st.bedtimeNext) || h >= 18 || (h >= 17 && !!stage?.bedtime && stage.bedtime[0] < 20)
  return (
    <>
      <WindowCard ctx={ctx} stage={stage} months={months} week={week} />
      {showRoutine && <RoutineCard ctx={ctx} months={months} done={done} sleeping={st?.kind === 'sleeping'} />}
    </>
  )
}

function WindowCard({ ctx, stage, months, week }: { ctx: Ctx; stage: SleepStage | null; months: number | null; week: Entry[] }) {
  const name = ctx.child.name
  if (!stage) {
    return (
      <section className="card window-card">
        <div className="card-head"><h3>Ventana de sueño</h3></div>
        <p className="muted">{months === null ? `Añade la fecha de nacimiento de ${name} en Ajustes para calcular sus ventanas de sueño.` : 'A esta edad ya no se usan ventanas de sueño: lo que más ayuda es un horario y una rutina fijos.'}</p>
        <SleepGuide stage={null} months={months} />
      </section>
    )
  }
  const st = windowState(week, stage)
  const mine = median(realWindows(week))
  const c = KINDS.sleep.color

  let main: ReactNode
  if (st.kind === 'none') {
    main = <p className="muted">Registra cuándo se duerme y cuándo se despierta (🌙 Sueño) y aquí verás cuándo toca volver a dormirla.</p>
  } else if (st.kind === 'sleeping') {
    const min = (Date.now() - st.since.getTime()) / 60000
    main = (
      <div className="win-now sleeping">
        <span className="win-emoji">😴</span>
        <div><b>Durmiendo desde las {fmtTime(st.since.toISOString())}</b><span className="muted">{hm(min)} · cuando se despierte, para el cronómetro y se calculará la siguiente ventana.</span></div>
      </div>
    )
  } else {
    const total = st.to.getTime() - st.since.getTime()
    const at = (d: Date) => Math.min(100, Math.max(0, ((d.getTime() - st.since.getTime()) / (total * 1.25)) * 100))
    const nowPct = at(new Date())
    const text = {
      early: { t: st.bedtimeNext ? 'Aún no toca acostarla' : 'Aún no toca dormir', s: st.bedtimeNext && st.routineAt ? `Empezad la rutina hacia las ${fmtTime(st.routineAt.toISOString())}` : `Faltan ${hm((st.from.getTime() - Date.now()) / 60000)} para su ventana`, cls: 'early' },
      now: { t: st.bedtimeNext ? 'Es la hora de acostarla' : 'Es el momento de dormirla', s: 'Fíjate en sus señales de sueño y acuéstala ya', cls: 'now' },
      late: { t: 'Se está pasando de su ventana', s: 'Puede estar sobrecansada: ambiente tranquilo, poca luz y a dormir cuanto antes', cls: 'late' },
    }[st.phase]
    main = (
      <>
        <div className={`win-now ${text.cls}`}>
          <span className="win-emoji">{st.phase === 'early' ? '🙂' : st.phase === 'now' ? '🥱' : '😣'}</span>
          <div><b>{text.t}</b><span className="muted">{text.s}</span></div>
        </div>
        <div className="win-times">
          <div><small>Despierta desde</small><b>{fmtTime(st.since.toISOString())}</b><small>{hm(st.awake)}</small></div>
          <div className="hl"><small>{st.bedtimeNext ? 'Acostarla para la noche' : 'Próximo sueño'}</small><b>{fmtTime(st.from.toISOString())} – {fmtTime(st.to.toISOString())}</b><small>{st.bedtimeNext ? `rutina ~${ROUTINE_MIN} min antes` : `ventana de ${hm(stage.wake[0])} a ${hm(stage.wake[1])}`}</small></div>
        </div>
        <div className="win-bar" style={{ ['--c' as any]: c }}>
          <span className="win-zone" style={{ left: `${at(st.from)}%`, width: `${at(st.to) - at(st.from)}%` }} />
          <span className="win-mark" style={{ left: `${nowPct}%` }} />
        </div>
        <div className="win-legend muted"><span>Se despertó</span><span><i className="lg-now" /> ahora <i className="lg-zone" /> ventana ideal</span></div>
      </>
    )
  }

  return (
    <section className="card window-card" style={{ ['--c' as any]: c }}>
      <div className="card-head"><h3>Ventana de sueño</h3><span className="pill accent">{stage.label}</span></div>
      {main}
      <p className="muted win-stage">
        A esta edad suele aguantar despierta <b className="ink">{hm(stage.wake[0])} a {hm(stage.wake[1])}</b>, con {stage.naps}
        {stage.bedtime ? <>, y acostarse entre las <b className="ink">{hourText(stage.bedtime[0])} y las {hourText(stage.bedtime[1])}</b>.</> : '.'}
        {mine !== null && <> Estos 7 días {name} ha aguantado de media <b className="ink">{hm(mine)}</b>.</>}
      </p>
      <SleepGuide stage={stage} months={months} />
    </section>
  )
}

function SleepGuide({ stage, months }: { stage: SleepStage | null; months: number | null }) {
  return (
    <details className="guide-toggle">
      <summary>Señales de sueño, rutinas y consejos</summary>
      <div className="guide">
        {stage && <p className="muted"><b className="ink">{stage.label}.</b> {stage.tip}</p>}
        <h4>Señales de que tiene sueño</h4>
        <div className="signs">
          <div><b className="ok-t">Pronto: acuéstala ya</b><ul>{TIRED_SIGNS.early.map((s) => <li key={s}>{s}</li>)}</ul></div>
          <div><b className="late-t">Tarde: ya está sobrecansada</b><ul>{TIRED_SIGNS.late.map((s) => <li key={s}>{s}</li>)}</ul></div>
        </div>
        <h4>Durante el día</h4>
        <ul>{DAY_TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
        <h4>La rutina de noche</h4>
        <ol className="routine-list">{routineFor(months).map((s) => <li key={s.id}><b>{s.icon} {s.label}.</b> <span className="muted">{s.hint}</span></li>)}</ol>
        <ul>{ROUTINE_TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
        <h4>🛡️ Sueño seguro</h4>
        <ul>{SAFE_SLEEP.map((t) => <li key={t}>{t}</li>)}</ul>
        <details className="sources">
          <summary>Fuentes y notas</summary>
          <ul>{SLEEP_SOURCES.map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noreferrer">{x.label}</a></li>)}</ul>
          <p className="muted">Las ventanas de sueño son una regla práctica muy usada, no una norma médica: cada bebé tiene su ritmo y sus señales mandan más que el reloj. Ante dudas, vuestra pediatra.</p>
        </details>
      </div>
    </details>
  )
}

function RoutineCard({ ctx, months, done, sleeping }: { ctx: Ctx; months: number | null; done: Map<string, Entry>; sleeping: boolean }) {
  const steps = useMemo(() => routineFor(months), [months])
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const count = steps.filter((s) => done.has(s.id)).length

  async function toggle(s: RoutineStep) {
    setBusy(s.id); setErr(null)
    try {
      const prev = done.get(s.id)
      if (prev) await api.deleteEntry(prev.id)
      else {
        const now = new Date().toISOString()
        const hid = ctx.m.household.id, child_id = ctx.child.id
        await api.addEntry(hid, { kind: 'note', child_id, started_at: now, ended_at: null, data: { routine: s.id, label: s.label }, note: null }, ctx.m.me)
        if (s.logs === 'bath') await api.addEntry(hid, { kind: 'bath', child_id, started_at: now, ended_at: null, data: {}, note: null }, ctx.m.me)
        if (s.logs === 'sleep' && !sleeping) { await api.addEntry(hid, { kind: 'sleep', child_id, started_at: now, ended_at: null, data: {}, note: null }, ctx.m.me); remember(child_id, 'sleep', {}) }
      }
      ctx.refresh()
    } catch (x: any) { setErr(x.message) } finally { setBusy(null) }
  }

  return (
    <section className="card routine-card">
      <div className="card-head"><h3>Rutina de esta noche</h3><span className={count === steps.length ? 'status ok' : 'pill'}>{count} de {steps.length}</span></div>
      <p className="muted small-top">Marcad cada paso al hacerlo: el otro lo ve al momento en su móvil.</p>
      <div className="routine">
        {steps.map((s, i) => {
          const e = done.get(s.id)
          return (
            <button key={s.id} className={e ? 'step on' : 'step'} disabled={busy !== null} onClick={() => toggle(s)} style={{ ['--i' as any]: i }}>
              <span className="step-check">{e ? <Check size={14} strokeWidth={3} /> : i + 1}</span>
              <span className="step-ic">{s.icon}</span>
              <span className="step-body"><b>{s.label}</b><small className="muted">{e ? `${fmtTime(e.started_at)}${e.created_by_name ? ` · ${e.created_by_name}` : ''}` : s.hint}</small></span>
            </button>
          )
        })}
      </div>
      {err && <p className="error">{err}</p>}
    </section>
  )
}
