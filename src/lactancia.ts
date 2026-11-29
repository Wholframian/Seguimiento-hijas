/**
 * Consultas de compatibilidad con la lactancia en e-lactancia.org (APILAM).
 *
 * e-lactancia no ofrece una API pública, así que la app pregunta a su web a través
 * de la Edge Function «elactancia» (supabase/functions/elactancia) solo cuando
 * alguien busca. No se copia ni se descarga su base de datos.
 */

export type LactLevel = 'compatible' | 'probable' | 'limitada' | 'incompatible'

/** Los cuatro niveles de riesgo que usa e-lactancia.org. */
export const LACT_LEVELS: Record<LactLevel, { label: string; hint: string; color: string }> = {
  compatible: { label: 'Compatible', hint: 'Riesgo muy bajo. Seguro, mejor opción.', color: '#4f9d3a' },
  probable: { label: 'Compatibilidad probable', hint: 'Riesgo bajo. Bastante seguro.', color: '#d6b11f' },
  limitada: { label: 'Compatibilidad limitada', hint: 'Riesgo alto. Poco seguro: buscar alternativa.', color: '#e07b24' },
  incompatible: { label: 'Incompatible', hint: 'Riesgo muy alto. Muy inseguro: usar alternativa.', color: '#d1453b' },
}

export const LACT_ORDER: LactLevel[] = ['compatible', 'probable', 'limitada', 'incompatible']

/** e-lactancia numera los niveles de 0 (compatible) a 3 (incompatible). */
export const levelFromNum = (n: number | null | undefined): LactLevel | undefined => (n == null ? undefined : LACT_ORDER[n])

export const TERM_TYPES: Record<string, string> = {
  producto: 'Producto', marca: 'Marca comercial', sinonimo: 'Sinónimo', escritura: 'Otro nombre', grupo: 'Grupo',
}

export interface LactSuggestion { id: number; type: string; name: string }

export interface LactResult {
  name: string | null
  level: number | null
  summary: string[]
  components: { level: number; name: string; url: string }[]
  url: string
}

export const ELACTANCIA_HOME = 'https://www.e-lactancia.org/'

/** Plan B si la Edge Function no responde: búsqueda del término en internet. */
export function searchUrl(term: string): string {
  return 'https://www.google.com/search?q=' + encodeURIComponent(`site:e-lactancia.org ${term.trim()}`)
}

/** Solo aceptamos enlaces a e-lactancia.org para la ficha guardada. */
export function isELactanciaUrl(u: string): boolean {
  try {
    const h = new URL(u).hostname
    return h === 'e-lactancia.org' || h.endsWith('.e-lactancia.org')
  } catch { return false }
}

export interface LactData {
  product: string
  level?: LactLevel
  url?: string
}
