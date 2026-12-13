import type { SVGProps } from 'react'

/**
 * Iconos de línea propios con el mismo estilo que lucide (24×24, trazo 2, extremos redondeados)
 * para lo que lucide no tiene: biberón, pañal y caca.
 */
type P = SVGProps<SVGSVGElement> & { size?: number | string }

function Svg({ size = 24, children, ...rest }: P) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      {children}
    </svg>
  )
}

export function BottleIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M10 2h4" />
      <path d="M10.5 2v2.2L9 5.5h6l-1.5-1.3V2" />
      <path d="M8.5 8.5A1.5 1.5 0 0 1 9 5.5h6a1.5 1.5 0 0 1 .5 3V20a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2z" />
      <path d="M8.5 12h3M8.5 15h3M8.5 18h3" />
    </Svg>
  )
}

export function DiaperIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M3 6h18v3.5c-2.8.6-5 3-5.5 6.5L15 18H9l-.5-2C8 12.5 5.8 10.1 3 9.5z" />
      <path d="M3 9.5h18" />
      <path d="M9.5 18c.6 1.3 1.4 2 2.5 2s1.9-.7 2.5-2" />
    </Svg>
  )
}

export function PooIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M12 6c0-1.6.9-2.6 2.2-3" />
      <path d="M8.6 10A2.4 2.4 0 0 1 10.5 6h3a2.4 2.4 0 0 1 1.9 4" />
      <path d="M5.8 15A2.9 2.9 0 0 1 8 10h8a2.9 2.9 0 0 1 2.2 5" />
      <path d="M4.5 20.5h15A1.5 1.5 0 0 0 21 19a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4 1.5 1.5 0 0 0 1.5 1.5z" />
    </Svg>
  )
}
