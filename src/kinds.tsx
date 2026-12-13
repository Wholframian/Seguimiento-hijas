import type { ReactNode } from 'react'
import { Bath, NotebookPen, Pill, Ruler, Stethoscope, Thermometer, Moon } from 'lucide-react'
import { BottleIcon, DiaperIcon } from './icons'
import { POO_COLORS, type PooColor } from './firstDays'
import { LACT_LEVELS, type LactLevel } from './lactancia'
import type { Entry, Kind } from './types'

export interface KindInfo {
  label: string
  icon: ReactNode
  color: string
  /** Tiene inicio y fin (cronómetro). */
  timed?: boolean
}

export const KINDS: Record<Kind, KindInfo> = {
  feed: { label: 'Toma', icon: <BottleIcon size="1em" />, color: '#ec8f4f', timed: true },
  sleep: { label: 'Sueño', icon: <Moon size="1em" />, color: '#6f7fd8', timed: true },
  diaper: { label: 'Pañal', icon: <DiaperIcon size="1em" />, color: '#5ea67b' },
  bath: { label: 'Baño', icon: <Bath size="1em" />, color: '#34a9bd' },
  temperature: { label: 'Temperatura', icon: <Thermometer size="1em" />, color: '#e2654f' },
  medicine: { label: 'Medicina', icon: <Pill size="1em" />, color: '#9a6ad8' },
  health: { label: 'Salud', icon: <Stethoscope size="1em" />, color: '#d9507a' },
  growth: { label: 'Crecimiento', icon: <Ruler size="1em" />, color: '#2a9d8f' },
  note: { label: 'Nota', icon: <NotebookPen size="1em" />, color: '#a07c62' },
}

/** Color de las cacas (no es un tipo de registro, pero se muestra en resúmenes). */
export const POO_COLOR = '#a47148'

export const KIND_ORDER: Kind[] = ['feed', 'sleep', 'diaper', 'bath', 'temperature', 'medicine', 'health', 'growth', 'note']

export const FEED_TYPES: Record<string, string> = {
  breast_left: 'Pecho izquierdo',
  breast_right: 'Pecho derecho',
  bottle: 'Biberón',
  solid: 'Sólidos',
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
      if (d.milestone) parts.push('Hito')
      if (d.lactancia) {
        parts.push(`Consulta lactancia: ${d.lactancia.product}`)
        if (LACT_LEVELS[d.lactancia.level as LactLevel]) parts.push(LACT_LEVELS[d.lactancia.level as LactLevel].label.toLowerCase())
      }
      break
  }
  return parts.filter(Boolean).join(' · ')
}
