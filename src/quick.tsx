import { useState, type ReactNode } from 'react'
import { POO_COLORS, type PooColor } from './firstDays'
import { KINDS, PUMP_STORAGE } from './kinds'
import type { Entry, Kind } from './types'

/** Lo último que se usó en cada apartado, para ofrecerlo con un toque. */
export interface Memory {
  /** Último tipo de toma. */
  feedType?: string
  /** Último pecho usado y el que tocaría ahora. */
  lastSide?: 'breast_left' | 'breast_right'
  nextSide?: 'breast_left' | 'breast_right'
  bottle?: { amount_ml?: number; milk?: string }
  meds: { name: string; dose?: string }[]
  tempMethod?: string
  /** Última extracción con sacaleches. */
  pump?: { side?: string; amount_ml?: number; storage?: string }
}

interface Stored { feedType?: string; lastSide?: Memory['lastSide']; bottle?: Memory['bottle']; meds?: Memory['meds']; tempMethod?: string; pump?: Memory['pump'] }

const key = (childId: string) => `quick-${childId}`
function load(childId: string): Stored {
  try { return JSON.parse(localStorage.getItem(key(childId)) || '{}') } catch { return {} }
}
function store(childId: string, s: Stored) {
  try { localStorage.setItem(key(childId), JSON.stringify(s)) } catch { /* vacío */ }
}

/** Junta lo que dicen los registros recientes (también los de la pareja) con lo guardado en este móvil. */
export function recall(childId: string, recent?: Entry[]): Memory {
  const s = load(childId)
  const list = (recent ?? []).filter((e) => e.child_id === childId)
  const feeds = list.filter((e) => e.kind === 'feed')
  const breast = feeds.find((e) => String(e.data.type).startsWith('breast'))
  const bottle = feeds.find((e) => e.data.type === 'bottle')
  const temp = list.find((e) => e.kind === 'temperature')
  const pumps = list.filter((e) => e.kind === 'pump')
  const pumpAmount = pumps.find((e) => e.data.amount_ml)
  const lastSide = (breast?.data.type as Memory['lastSide']) ?? s.lastSide
  const meds = [...(s.meds ?? [])]
  for (const e of list) {
    if (e.kind !== 'medicine' || !e.data.name) continue
    if (!meds.some((m) => m.name.toLowerCase() === String(e.data.name).toLowerCase())) meds.push({ name: e.data.name, dose: e.data.dose })
  }
  return {
    feedType: feeds[0]?.data.type ?? s.feedType,
    lastSide,
    nextSide: lastSide ? (lastSide === 'breast_left' ? 'breast_right' : 'breast_left') : undefined,
    bottle: bottle ? { amount_ml: bottle.data.amount_ml, milk: bottle.data.milk } : s.bottle,
    meds: meds.slice(0, 4),
    tempMethod: temp?.data.method ?? s.tempMethod,
    pump: pumps[0] ? { side: pumps[0].data.side, amount_ml: pumpAmount?.data.amount_ml ?? s.pump?.amount_ml, storage: pumpAmount?.data.storage ?? s.pump?.storage } : s.pump,
  }
}

/** Apunta lo que se acaba de guardar para la próxima vez. */
export function remember(childId: string, kind: Kind, d: Record<string, any>) {
  const s = load(childId)
  if (kind === 'feed' && d.type) {
    s.feedType = d.type
    if (String(d.type).startsWith('breast')) s.lastSide = d.type
    if (d.type === 'bottle') s.bottle = { amount_ml: d.amount_ml, milk: d.milk }
  }
  if (kind === 'medicine' && d.name) {
    s.meds = [{ name: d.name, dose: d.dose }, ...(s.meds ?? []).filter((m) => m.name.toLowerCase() !== String(d.name).toLowerCase())].slice(0, 4)
  }
  if (kind === 'temperature' && d.method) s.tempMethod = d.method
  if (kind === 'pump') s.pump = { side: d.side ?? s.pump?.side, amount_ml: d.amount_ml ?? s.pump?.amount_ml, storage: d.storage ?? s.pump?.storage }
  store(childId, s)
}

/** Apartados que abren con botones rápidos en lugar del formulario. */
export function hasQuick(kind: Kind, mem: Memory) {
  return kind === 'feed' || kind === 'pump' || kind === 'sleep' || kind === 'diaper' || kind === 'bath' || (kind === 'medicine' && mem.meds.length > 0)
}

const AMOUNTS = [60, 90, 120, 150, 180]
const PUMP_AMOUNTS = [30, 60, 90, 120, 150, 180]
const MILK: Record<string, string> = { formula: 'Fórmula', breast_milk: 'Leche materna' }

interface Props {
  kind: Kind
  mem: Memory
  busy: boolean
  err: string | null
  /** `ended`: la extracción ya terminó (no deja el cronómetro en marcha). */
  onSave: (d: Record<string, any>, ended?: boolean) => void
  /** Al parar el cronómetro del sacaleches: solo falta la cantidad. */
  finish?: boolean
  onMore: (d?: Record<string, any>) => void
}

function Tile({ icon, color, title, sub, badge, onClick, disabled, wide, duo }: { icon: ReactNode; duo?: boolean; color: string; title: string; sub?: string; badge?: string; onClick: () => void; disabled?: boolean; wide?: boolean }) {
  return (
    <button type="button" className={wide ? 'qtile wide' : 'qtile'} style={{ ['--c' as any]: color }} onClick={onClick} disabled={disabled}>
      {badge && <span className="qbadge">{badge}</span>}
      <span className={duo ? 'kind-dot big duo' : 'kind-dot big'} style={{ ['--c' as any]: color }}>{icon}</span>
      <span className="qtext"><b>{title}</b>{sub && <small>{sub}</small>}</span>
    </button>
  )
}

export function QuickPanel({ kind, mem, busy, err, onSave, onMore, finish }: Props) {
  const [step, setStep] = useState<null | 'bottle' | 'poo' | 'both' | 'pumped'>(finish ? 'pumped' : null)
  const [milk, setMilk] = useState(mem.bottle?.milk ?? 'formula')
  const [storage, setStorage] = useState(mem.pump?.storage ?? 'fridge')
  const [pumpSide, setPumpSide] = useState(mem.pump?.side ?? 'both')
  const c = KINDS[kind].color
  const side = (s: 'breast_left' | 'breast_right') => s === 'breast_left' ? 'izquierdo' : 'derecho'

  let body: ReactNode = null
  let moreText = 'Más opciones (otra hora, notas…)'

  if (kind === 'feed' && step !== 'bottle') {
    body = <>
      <div className="qgrid">
        {(['breast_left', 'breast_right'] as const).map((s) => (
          <Tile key={s} icon="🤱" color={c} title={`Pecho ${side(s)}`} sub="▶ Empezar ahora" badge={mem.nextSide === s ? 'Le toca' : undefined} disabled={busy} onClick={() => onSave({ type: s })} />
        ))}
        <Tile icon="🍼" color={c} title="Biberón" sub={mem.bottle?.amount_ml ? `Último: ${mem.bottle.amount_ml} ml` : 'Elegir cantidad'} disabled={busy} onClick={() => setStep('bottle')} />
        <Tile icon="🥣" color={c} title="Sólidos" sub="Anotar qué ha comido" disabled={busy} onClick={() => onMore({ type: 'solid' })} />
      </div>
      {mem.lastSide && <p className="muted qhint">La última toma al pecho fue del {side(mem.lastSide)}.</p>}
    </>
  }

  if (kind === 'feed' && step === 'bottle') {
    const amounts = mem.bottle?.amount_ml && !AMOUNTS.includes(mem.bottle.amount_ml) ? [...AMOUNTS, mem.bottle.amount_ml].sort((a, b) => a - b) : AMOUNTS
    body = <>
      <div className="seg">
        {Object.entries(MILK).map(([k, l]) => <button key={k} type="button" className={milk === k ? 'on' : ''} onClick={() => setMilk(k)}>{l}</button>)}
      </div>
      <span className="field-label">Toca la cantidad y se guarda</span>
      <div className="qamounts">
        {amounts.map((a) => (
          <button key={a} type="button" className={mem.bottle?.amount_ml === a ? 'qamount last' : 'qamount'} disabled={busy} onClick={() => onSave({ type: 'bottle', amount_ml: a, milk })}>
            <b>{a}</b><small>ml</small>
          </button>
        ))}
      </div>
      <button type="button" className="link" onClick={() => setStep(null)}>← Volver</button>
    </>
    moreText = 'Otra cantidad u otra hora'
  }

  if (kind === 'pump' && step !== 'pumped') {
    const sides: [string, string, string][] = [['both', 'Ambos pechos', '🤱'], ['left', 'Izquierdo', '◀'], ['right', 'Derecho', '▶']]
    body = <>
      <div className="qgrid">
        {sides.map(([k, t, ic]) => (
          <Tile key={k} wide={k === 'both'} icon={k === 'both' ? KINDS.pump.icon : <span className="side-ic">{ic}</span>} color={c} title={t} sub="▶ Empezar ahora" badge={mem.pump?.side === k ? 'Último' : undefined} disabled={busy} onClick={() => onSave({ side: k })} />
        ))}
      </div>
      <button type="button" className="qline" style={{ ['--c' as any]: c }} disabled={busy} onClick={() => setStep('pumped')}>
        <span className="qline-ic">✓</span><span><b>Ya he terminado</b><small>Anotar la cantidad sin cronómetro</small></span>
      </button>
    </>
    moreText = 'Otra hora o más detalles'
  }

  if (kind === 'pump' && step === 'pumped') {
    const amounts = mem.pump?.amount_ml && !PUMP_AMOUNTS.includes(mem.pump.amount_ml) ? [...PUMP_AMOUNTS, mem.pump.amount_ml].sort((a, b) => a - b) : PUMP_AMOUNTS
    body = <>
      {finish && <p className="qtitle">¿Cuánta leche ha salido?</p>}
      {!finish && <div className="seg">
        {(['both', 'left', 'right'] as const).map((k) => <button key={k} type="button" className={pumpSide === k ? 'on' : ''} onClick={() => setPumpSide(k)}>{k === 'both' ? 'Ambos' : k === 'left' ? 'Izquierdo' : 'Derecho'}</button>)}
      </div>}
      <span className="field-label">La leche va a…</span>
      <div className="seg">
        {Object.entries(PUMP_STORAGE).map(([k, l]) => <button key={k} type="button" className={storage === k ? 'on' : ''} onClick={() => setStorage(k)}>{l}</button>)}
      </div>
      <span className="field-label">Toca la cantidad total y se guarda</span>
      <div className="qamounts">
        {amounts.map((a) => (
          <button key={a} type="button" className={mem.pump?.amount_ml === a ? 'qamount last' : 'qamount'} style={{ ['--accent' as any]: c }} disabled={busy} onClick={() => onSave({ amount_ml: a, storage, ...(finish ? {} : { side: pumpSide }) }, true)}>
            <b>{a}</b><small>ml</small>
          </button>
        ))}
      </div>
      {finish
        ? <button type="button" className="secondary" disabled={busy} onClick={() => onSave({}, true)}>Guardar sin cantidad</button>
        : <button type="button" className="link" onClick={() => setStep(null)}>← Volver</button>}
    </>
    moreText = 'Otra cantidad u otra hora'
    return <Shell err={err} moreText={moreText} onMore={() => onMore({ storage, ...(finish ? {} : { side: pumpSide }) })}>{body}</Shell>
  }

  if (kind === 'sleep') {
    body = <div className="qgrid one"><Tile wide icon="🌙" color={c} title="Empieza a dormir" sub="▶ Empezar ahora" disabled={busy} onClick={() => onSave({})} /></div>
    moreText = 'Registrar un sueño que ya terminó'
  }

  if (kind === 'diaper' && !step) {
    body = <div className="qgrid">
      <Tile icon="💧" color={c} title="Pis" sub="Guardar ahora" disabled={busy} onClick={() => onSave({ type: 'pee' })} />
      <Tile icon="💩" color={c} title="Caca" sub="Elegir color" disabled={busy} onClick={() => setStep('poo')} />
      <Tile duo icon="💧💩" color={c} title="Pis y caca" sub="Elegir color" disabled={busy} onClick={() => setStep('both')} />
      <Tile icon="✨" color={c} title="Seco" sub="Guardar ahora" disabled={busy} onClick={() => onSave({ type: 'dry' })} />
    </div>
    moreText = 'Más detalles (rojez, otra hora…)'
  }

  if (kind === 'diaper' && (step === 'poo' || step === 'both')) {
    const type = step
    body = <>
      <span className="field-label">Color de la caca · toca y se guarda</span>
      <div className="qcolors">
        {(Object.entries(POO_COLORS) as [PooColor, (typeof POO_COLORS)[PooColor]][]).map(([k, pc]) => (
          <button key={k} type="button" className="qcolor" disabled={busy} onClick={() => onSave({ type, color: k })} title={pc.hint}>
            <span className="swatch" style={{ background: pc.swatch }} />{pc.label}
          </button>
        ))}
      </div>
      <div className="actions">
        <button type="button" className="secondary" onClick={() => setStep(null)}>← Volver</button>
        <button type="button" className="primary" disabled={busy} onClick={() => onSave({ type })}>Guardar sin color</button>
      </div>
    </>
    moreText = 'Más detalles (sangre, rojez, otra hora…)'
    return <Shell err={err} moreText={moreText} onMore={() => onMore({ type })}>{body}</Shell>
  }

  if (kind === 'bath') {
    body = <div className="qgrid one"><Tile wide icon="🛁" color={c} title="Baño hecho" sub="Guardar ahora" disabled={busy} onClick={() => onSave({})} /></div>
    moreText = 'Añadir detalles (temperatura, pelo, crema…)'
  }

  if (kind === 'medicine') {
    body = <>
      <span className="field-label">Toca y se guarda con la hora de ahora</span>
      <div className="qgrid">
        {mem.meds.map((m) => <Tile key={m.name} icon="💊" color={c} title={m.name} sub={m.dose || 'Sin dosis'} disabled={busy} onClick={() => onSave({ name: m.name, ...(m.dose ? { dose: m.dose } : {}) })} />)}
      </div>
    </>
    moreText = 'Otro medicamento u otra dosis'
  }

  return <Shell err={err} moreText={moreText} onMore={() => onMore(step === 'bottle' ? { type: 'bottle', milk, ...(mem.bottle?.amount_ml ? { amount_ml: mem.bottle.amount_ml } : {}) } : undefined)}>{body}</Shell>
}

function Shell({ children, err, moreText, onMore }: { children: ReactNode; err: string | null; moreText: string; onMore: () => void }) {
  return (
    <div className="stack quick-panel">
      {children}
      {err && <p className="error">{err}</p>}
      <button type="button" className="link" onClick={onMore}>{moreText}</button>
    </div>
  )
}
