/**
 * Consultas de compatibilidad con la lactancia en e-lactancia.org (APILAM).
 *
 * e-lactancia no ofrece una API pública ni una página de resultados por texto libre
 * (su buscador solo autocompleta desde su propia web), así que la app no copia ni
 * descarga sus datos: abre la búsqueda en su web y deja guardar el resultado que
 * se ha leído allí, con el enlace a la ficha.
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

export const ELACTANCIA_HOME = 'https://www.e-lactancia.org/'

/** Búsqueda de un término dentro de e-lactancia.org (su web no acepta búsquedas por enlace). */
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
