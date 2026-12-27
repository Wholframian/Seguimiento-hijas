import type { ReactNode } from 'react'
import { POO_COLORS, type PooColor } from './firstDays'
import { LACT_LEVELS, type LactLevel } from './lactancia'
import type { Entry, Kind } from './types'

/** Icono de pañal (no existe emoji de pañal). Se dibuja al tamaño del texto, como un emoji. */
function DiaperIcon() {
  return (
    <svg viewBox="1 3.5 22 17" width="1.3em" height="1em" style={{ verticalAlign: '-0.15em' }} aria-label="Pañal" role="img">
      <path d="M3 6.5h18v3c0 1.8-2.6 3.2-4.6 6-1.2 1.7-2.4 3.3-4.4 3.3s-3.2-1.6-4.4-3.3C5.6 12.7 3 11.3 3 9.5z" fill="#fff" stroke="#5f7f9f" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M3 6.5h18v2.6H3z" fill="#cfe3f5" stroke="#5f7f9f" strokeWidth="1.2" strokeLinejoin="round" />
      <rect x="1.6" y="9.6" width="3.4" height="2.6" rx=".9" fill="#f4a3b4" stroke="#5f7f9f" strokeWidth=".8" />
      <rect x="19" y="9.6" width="3.4" height="2.6" rx=".9" fill="#f4a3b4" stroke="#5f7f9f" strokeWidth=".8" />
      <path d="M7.4 11.6c1 2.3 2.3 4.3 4.6 4.3s3.6-2 4.6-4.3" fill="none" stroke="#9fb7cf" strokeWidth="1" strokeLinecap="round" strokeDasharray="1.4 1.2" />
    </svg>
  )
}

/** Icono de sacaleches (no existe emoji). Embudo sobre un biberón, al tamaño del texto. */
function PumpIcon() {
  return (
    <svg viewBox="2 1.6 19 20.8" width="1.15em" height="1.25em" style={{ verticalAlign: '-0.25em' }} aria-label="Sacaleches" role="img">
      <path d="M5.2 2.6h10.6c.6 0 .9.7.5 1.2L12.6 8v1.4H8.4V8L4.7 3.8c-.4-.5-.1-1.2.5-1.2z" fill="#f7d9e6" stroke="#8a4b67" strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M12.6 5.2h3.2c1.6 0 2.6 1 2.6 2.4v1.6" fill="none" stroke="#8a4b67" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="18.4" cy="10.2" r="1.3" fill="#f4a3c0" stroke="#8a4b67" strokeWidth=".9" />
      <rect x="7.6" y="9.2" width="5.8" height="2" rx=".5" fill="#cfe3f5" stroke="#8a4b67" strokeWidth="1" />
      <path d="M7.4 11.2h6.2v8.6c0 1-.8 1.8-1.8 1.8H9.2c-1 0-1.8-.8-1.8-1.8z" fill="#fff" stroke="#8a4b67" strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M7.9 15.4h5.2v4.3c0 .7-.5 1.2-1.2 1.2H9.1c-.7 0-1.2-.5-1.2-1.2z" fill="#fdf3e1" />
      <path d="M9.2 13.6h1.6M9.2 15.4h1.6M9.2 17.2h1.6" stroke="#9fb7cf" strokeWidth=".8" strokeLinecap="round" />
    </svg>
  )
}

export interface KindInfo {
  label: string
  icon: ReactNode
  color: string
  /** Tiene inicio y fin (cronómetro). */
  timed?: boolean
}

export const KINDS: Record<Kind, KindInfo> = {
  feed: { label: 'Toma', icon: '🍼', color: '#ec8f4f', timed: true },
  pump: { label: 'Sacaleches', icon: <PumpIcon />, color: '#d47aa0', timed: true },
  sleep: { label: 'Sueño', icon: '🌙', color: '#6f7fd8', timed: true },
  diaper: { label: 'Pañal', icon: <DiaperIcon />, color: '#5ea67b' },
  bath: { label: 'Baño', icon: '🛁', color: '#34a9bd' },
  temperature: { label: 'Temperatura', icon: '🌡️', color: '#e2654f' },
  medicine: { label: 'Medicina', icon: '💊', color: '#9a6ad8' },
  health: { label: 'Salud', icon: '🩺', color: '#d9507a' },
  growth: { label: 'Crecimiento', icon: '📏', color: '#2a9d8f' },
  note: { label: 'Nota', icon: '📝', color: '#a07c62' },
}

/** Color de las cacas (no es un tipo de registro, pero se muestra en resúmenes). */
export const POO_COLOR = '#a47148'

export const KIND_ORDER: Kind[] = ['feed', 'sleep', 'diaper', 'pump', 'bath', 'temperature', 'medicine', 'health', 'growth', 'note']

export const FEED_TYPES: Record<string, string> = {
  breast_left: 'Pecho izquierdo',
  breast_right: 'Pecho derecho',
  bottle: 'Biberón',
  solid: 'Sólidos',
}

export const PUMP_SIDES: Record<string, string> = {
  both: 'Ambos pechos',
  left: 'Pecho izquierdo',
  right: 'Pecho derecho',
}

/** Qué se hace con la leche extraída. */
export const PUMP_STORAGE: Record<string, string> = {
  fridge: 'Nevera',
  freezer: 'Congelador',
  fed: 'Para ahora',
}

export const DIAPER_TYPES: Record<string, string> = {
  pee: 'Pis',
  poo: 'Caca',
  both: 'Pis y caca',
  dry: 'Seco',
}

export const HEALTH_TYPES: Record<string, string> = {
  symptom: 'Síntoma',
  vaccine: 'Vacuna',
  doctor: 'Cita médica',
  other: 'Otro',
}

export const TEMP_METHODS: Record<string, string> = {
  axillary: 'Axilar',
  rectal: 'Rectal',
  ear: 'Oído',
  forehead: 'Frente',
}

export function minutesBetween(a: string, b: string | null): number {
  const end = b ? new Date(b).getTime() : Date.now()
  return Math.max(0, Math.round((end - new Date(a).getTime()) / 60000))
}

export function fmtDuration(min: number): string {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} h ${m} min` : `${h} h`
}

/** Texto corto que describe un registro. */
export function describe(e: Entry): string {
  const d = e.data || {}
  const parts: string[] = []
  switch (e.kind) {
    case 'feed':
      parts.push(FEED_TYPES[d.type] ?? 'Toma')
      if (d.amount_ml) parts.push(`${d.amount_ml} ml`)
      if (d.food) parts.push(d.food)
      if (e.ended_at || d.type?.startsWith('breast')) parts.push(fmtDuration(minutesBetween(e.started_at, e.ended_at)))
      break
    case 'pump': {
      if (d.amount_ml) parts.push(`${d.amount_ml} ml`)
      parts.push(PUMP_SIDES[d.side] ?? 'Extracción')
      const min = minutesBetween(e.started_at, e.ended_at)
      if (!e.ended_at) parts.push('en curso…')
      else if (min > 0) parts.push(fmtDuration(min))
      if (d.storage) parts.push(PUMP_STORAGE[d.storage]?.toLowerCase())
      break
    }
    case 'sleep':
      parts.push(e.ended_at ? fmtDuration(minutesBetween(e.started_at, e.ended_at)) : 'durmiendo…')
      break
    case 'diaper':
      parts.push(DIAPER_TYPES[d.type] ?? 'Pañal')
      if (d.color && POO_COLORS[d.color as PooColor]) parts.push(POO_COLORS[d.color as PooColor].label.toLowerCase())
      if (d.blood) parts.push('con sangre')
      if (d.hard) parts.push('dura')
      if (d.dark_pee) parts.push('pis oscuro')
      if (d.rash) parts.push('rojez')
      break
    case 'bath':
      if (d.water_temp) parts.push(`agua a ${d.water_temp} °C`)
      if (d.hair) parts.push('con lavado de pelo')
      if (d.cream) parts.push('crema')
      break
    case 'temperature':
      if (d.value) parts.push(`${Number(d.value).toFixed(1)} °C`)
      if (d.method) parts.push(TEMP_METHODS[d.method])
      if (Number(d.value) >= 38) parts.push('fiebre')
      break
    case 'medicine':
      if (d.name) parts.push(d.name)
      if (d.dose) parts.push(d.dose)
      break
    case 'health':
      parts.push(HEALTH_TYPES[d.type] ?? 'Salud')
      if (d.title) parts.push(d.title)
      break
    case 'growth':
      if (d.weight_kg) parts.push(`${d.weight_kg} kg`)
      if (d.height_cm) parts.push(`${d.height_cm} cm`)
      if (d.head_cm) parts.push(`cabeza ${d.head_cm} cm`)
      break
    case 'note':
      if (d.milestone) parts.push('⭐ Hito')
      if (d.routine) parts.push(`🌙 Rutina de noche: ${d.label ?? d.routine}`)
      if (d.lactancia) {
        parts.push(`🤱 Consulta lactancia: ${d.lactancia.product}`)
        if (LACT_LEVELS[d.lactancia.level as LactLevel]) parts.push(LACT_LEVELS[d.lactancia.level as LactLevel].label.toLowerCase())
      }
      break
  }
  return parts.filter(Boolean).join(' · ')
}
