// Ventanas de sueño (tiempo que aguanta despierta entre dos sueños) y rutinas para dormir.
// Las ventanas son una regla práctica orientativa, no una norma médica: cada bebé tiene su ritmo
// y lo que mejor funciona es mirar sus señales de sueño. Fuentes al final.

import type { Entry } from './types'

export interface SleepStage {
  label: string
  /** Minutos despierta entre dos sueños: [mínimo, máximo]. */
  wake: [number, number]
  naps: string
  /** Hora recomendada para acostarla por la noche [desde, hasta] en horas decimales, o null si aún no tiene horario. */
  bedtime: [number, number] | null
  tip: string
}

export function sleepStageFor(months: number | null): SleepStage | null {
  if (months === null) return null
  if (months < 1) return { label: '0 a 4 semanas', wake: [35, 60], naps: 'muchos sueños cortos repartidos (6 a 8)', bedtime: null, tip: 'Aún no distingue el día de la noche. Duerme a ratos de día y de noche, casi siempre tras comer: es lo normal.' }
  if (months < 2) return { label: '1 a 2 meses', wake: [45, 75], naps: '4 a 6 siestas', bedtime: [21, 23], tip: 'Empieza a aparecer el ritmo día-noche: luz y ruido normal de día, oscuridad y calma de noche.' }
  if (months < 3) return { label: '2 a 3 meses', wake: [60, 90], naps: '4 a 5 siestas', bedtime: [20, 22], tip: 'Buen momento para empezar una rutina corta y siempre igual antes de la noche.' }
  if (months < 4) return { label: '3 a 4 meses', wake: [75, 120], naps: '4 siestas', bedtime: [19.5, 21], tip: 'La hora de acostarse se va adelantando. Hacia los 4 meses es normal que el sueño cambie y se despierte más.' }
  if (months < 6) return { label: '4 a 6 meses', wake: [105, 150], naps: '3 a 4 siestas', bedtime: [19, 20.5], tip: 'Las siestas se van ordenando. Intenta acostarla somnolienta pero despierta para que aprenda a dormirse.' }
  if (months < 8) return { label: '6 a 8 meses', wake: [120, 180], naps: '2 a 3 siestas', bedtime: [19, 20.5], tip: 'Suele pasar de 3 a 2 siestas: mañana y primera hora de la tarde.' }
  if (months < 10) return { label: '8 a 10 meses', wake: [150, 210], naps: '2 siestas', bedtime: [19, 20.5], tip: 'Puede haber despertares por ansiedad de separación: la rutina de siempre le da seguridad.' }
  if (months < 14) return { label: '10 a 14 meses', wake: [180, 240], naps: '2 siestas', bedtime: [19, 20.5], tip: 'Mantén 2 siestas hasta que le cueste mucho dormir la segunda.' }
  if (months < 18) return { label: '14 a 18 meses', wake: [240, 330], naps: '1 a 2 siestas', bedtime: [19, 20.5], tip: 'Suele pasar a una sola siesta después de comer.' }
  if (months < 36) return { label: '18 meses a 3 años', wake: [300, 360], naps: '1 siesta después de comer', bedtime: [19.5, 21], tip: 'Una siesta de 1 a 3 h después de comer y horario fijo de acostarse.' }
  if (months < 60) return { label: '3 a 5 años', wake: [360, 480], naps: '1 siesta o ninguna', bedtime: [20, 21], tip: 'Muchos dejan la siesta. Si la hace, que no sea muy tarde para no retrasar la noche.' }
  return null
}

/** Hora decimal (19.5) → «19:30». */
export const hourText = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`

const MIN = 60000

/** Sueños ya terminados o en curso, del más antiguo al más reciente. */
function sleeps(entries: Entry[]) {
  return entries.filter((e) => e.kind === 'sleep').sort((a, b) => a.started_at.localeCompare(b.started_at))
}

/**
 * Ventanas reales de esta niña: minutos entre que se despierta de día y vuelve a dormirse.
 * Solo cuenta despertares entre las 7 y las 19 y huecos de 15 min a 8 h, para no mezclar tomas nocturnas ni olvidos.
 */
export function realWindows(entries: Entry[]): number[] {
  const s = sleeps(entries)
  const out: number[] = []
  for (let i = 1; i < s.length; i++) {
    const end = s[i - 1].ended_at
    if (!end) continue
    const h = new Date(end).getHours()
    if (h < 7 || h >= 19) continue
    const gap = (new Date(s[i].started_at).getTime() - new Date(end).getTime()) / MIN
    if (gap >= 15 && gap <= 480) out.push(gap)
  }
  return out
}

export function median(xs: number[]): number | null {
  if (!xs.length) return null
  const a = [...xs].sort((x, y) => x - y)
  const m = Math.floor(a.length / 2)
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2
}

export type WindowState =
  | { kind: 'none' }
  | { kind: 'sleeping'; since: Date }
  | { kind: 'awake'; since: Date; awake: number; from: Date; to: Date; phase: 'early' | 'now' | 'late'; bedtimeNext: boolean; routineAt: Date | null }

/** Minutos que suele durar la rutina de noche: se empieza antes de la hora de acostarla. */
export const ROUTINE_MIN = 30

/** Dónde está ahora la niña respecto a su ventana de sueño. */
export function windowState(entries: Entry[], stage: SleepStage, now = new Date()): WindowState {
  const s = sleeps(entries)
  const lastSleep = s[s.length - 1]
  if (!lastSleep) return { kind: 'none' }
  if (!lastSleep.ended_at) return { kind: 'sleeping', since: new Date(lastSleep.started_at) }
  const since = new Date(lastSleep.ended_at)
  const awake = (now.getTime() - since.getTime()) / MIN
  if (awake > 12 * 60) return { kind: 'none' }
  let from = new Date(since.getTime() + stage.wake[0] * MIN)
  let to = new Date(since.getTime() + stage.wake[1] * MIN)
  // Si la ventana cae ya en la hora de acostarse, lo siguiente es la noche: se usa esa hora,
  // porque la última ventana del día suele ser la más larga.
  let bedtimeNext = false
  if (stage.bedtime) {
    const bed0 = new Date(since); bed0.setHours(0, 0, 0, 0); bed0.setTime(bed0.getTime() + stage.bedtime[0] * 3600000)
    const bed1 = new Date(bed0.getTime() + (stage.bedtime[1] - stage.bedtime[0]) * 3600000)
    const hour = since.getHours() + since.getMinutes() / 60
    if (hour >= 12 && hour < stage.bedtime[1] && to.getTime() >= bed0.getTime()) {
      bedtimeNext = true
      // Se acuesta dentro de la franja recomendada, sin pasarse mucho de su ventana máxima.
      from = new Date(Math.max(bed0.getTime(), from.getTime()))
      to = new Date(Math.max(from.getTime() + 30 * MIN, Math.min(bed1.getTime(), to.getTime() + 45 * MIN)))
    }
  }
  const phase = now < from ? 'early' : now <= to ? 'now' : 'late'
  const routineAt = bedtimeNext ? new Date(from.getTime() - ROUTINE_MIN * MIN) : null
  return { kind: 'awake', since, awake, from, to, phase, bedtimeNext, routineAt }
}

export const TIRED_SIGNS = {
  early: ['Mirada perdida o fija', 'Bosteza', 'Se frota los ojos o las orejas', 'Cejas o párpados enrojecidos', 'Se mueve menos, más quieta y callada', 'Gira la cabeza, aparta la mirada'],
  late: ['Llora y cuesta calmarla', 'Arquea la espalda, se pone rígida', 'Movimientos bruscos de brazos y piernas', 'Muy activa o nerviosa de repente'],
}

export interface RoutineStep {
  id: string
  icon: string
  label: string
  hint: string
  /** Al marcarlo, además de anotarlo, se registra este tipo. */
  logs?: 'bath' | 'sleep'
}

/** Rutina de noche: los mismos pasos, en el mismo orden y más o menos a la misma hora. */
export function routineFor(months: number | null): RoutineStep[] {
  const newborn = months !== null && months < 2
  const big = months !== null && months >= 12
  return [
    { id: 'dim', icon: '💡', label: 'Bajar luces y ruido', hint: 'Casa en calma, nada de pantallas cerca.' },
    { id: 'bath', icon: '🛁', label: 'Baño', hint: newborn ? 'Corto y templado (unos 37 °C). No hace falta a diario.' : 'Templado y tranquilo, sin juegos que la activen.', logs: 'bath' },
    { id: 'massage', icon: '🧴', label: 'Masaje y crema', hint: 'Movimientos lentos, en penumbra.' },
    { id: 'pajamas', icon: '👶', label: 'Pañal limpio y pijama', hint: 'Ropa cómoda, sin abrigarla de más.' },
    { id: 'feed', icon: '🍼', label: big ? 'Cena o última toma' : 'Última toma', hint: big ? 'Y lavar los dientes después.' : 'En la habitación, con poca luz y sin hablarle mucho.' },
    { id: 'song', icon: '🎵', label: big ? 'Cuento o canción' : 'Canción o nana', hint: 'Siempre la misma: le avisa de que toca dormir.' },
    { id: 'bed', icon: '🌙', label: 'A la cuna', hint: 'Boca arriba, somnolienta pero despierta. Empieza el cronómetro de sueño.', logs: 'sleep' },
  ]
}

/** Pasos de la rutina marcados en una noche (notas con data.routine). */
export function routineDone(entries: Entry[], since: Date): Map<string, Entry> {
  const out = new Map<string, Entry>()
  for (const e of entries) {
    if (e.kind !== 'note' || !e.data?.routine) continue
    if (new Date(e.started_at) < since) continue
    if (!out.has(e.data.routine)) out.set(e.data.routine, e)
  }
  return out
}

/** Desde cuándo cuenta «esta noche»: las 15:00 de hoy (o de ayer si aún es de madrugada). */
export function eveningStart(now = new Date()): Date {
  const d = new Date(now); d.setHours(15, 0, 0, 0)
  if (now.getHours() < 6) d.setDate(d.getDate() - 1)
  return d
}

export const DAY_TIPS = [
  'De día, luz natural y vida normal (también en las siestas); de noche, oscuridad, silencio y tomas sin estímulos.',
  'Mira el reloj y sus señales a la vez: si bosteza o se frota los ojos antes de la ventana, acuéstala ya.',
  'Una sobrecansada duerme peor, no mejor: pasarse de la ventana suele traer llanto y siestas cortas.',
  'Levantarla más o menos a la misma hora cada mañana ayuda a ordenar el resto del día.',
  'Que la última siesta no acabe demasiado cerca de la hora de acostarla.',
]

export const ROUTINE_TIPS = [
  'Lo que importa es repetir lo mismo cada noche, en el mismo orden: 20 a 30 minutos bastan.',
  'Que lo haga cualquiera de los dos igual: así se acostumbra a dormirse con ambos.',
  'Si os turnáis, el que no hace la rutina puede preparar el biberón, la habitación o descansar.',
  'Dejad dicho quién se levanta en cada despertar, y marcadlo en la app para que el otro lo vea.',
]

export const SAFE_SLEEP = [
  'Siempre boca arriba, en su cuna, sobre un colchón firme y plano.',
  'Cuna vacía: sin almohadas, peluches, chichoneras ni mantas sueltas.',
  'En vuestra habitación, en su propia cuna, al menos los 6 primeros meses.',
  'Sin humo de tabaco y sin abrigarla de más (habitación a unos 20-22 °C).',
  'La lactancia materna y el chupete al dormir (cuando la lactancia está bien establecida) protegen.',
]

export const SLEEP_SOURCES = [
  { label: 'AEP En Familia: «El sueño en los bebés»', url: 'https://enfamilia.aeped.es/edades-etapas/sueno-en-bebes' },
  { label: 'AEPap: Consejos preventivos sobre el sueño', url: 'https://aepap.org/wp-content/uploads/2024/02/PSI-Consejos-preventivos-sobre-el-sueno.pdf' },
  { label: 'AAP HealthyChildren.org: Hábitos de sueño saludables', url: 'https://www.healthychildren.org/Spanish/healthy-living/sleep/Paginas/healthy-sleep-habits-how-many-hours-does-your-child-need.aspx' },
  { label: 'AEP: Recomendaciones para un sueño seguro (muerte súbita del lactante)', url: 'https://enfamilia.aeped.es/prevencion/sindrome-muerte-subita-lactante' },
]
