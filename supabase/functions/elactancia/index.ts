// Edge Function «elactancia»: intermediario entre la app y e-lactancia.org (APILAM).
//
// e-lactancia no tiene API pública ni permite que otra web le pregunte desde el
// navegador, así que esta función hace dos cosas, solo cuando alguien busca:
//   POST { q: "ibupro" }                 -> sugerencias de su buscador
//   POST { id: 816, type: "producto" }    -> nivel de riesgo y enlace a la ficha
// No guarda ni copia su base de datos. Contenido de e-lactancia.org bajo CC BY-NC-SA 4.0.

const BASE = 'https://www.e-lactancia.org'
const ALLOWED_ORIGINS = ['https://wholframian.github.io', 'http://localhost:5173', 'http://localhost:5180']
const TYPES = ['producto', 'marca', 'sinonimo', 'escritura', 'grupo']

function cors(req: Request) {
  const origin = req.headers.get('origin') ?? ''
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  }
}

const decode = (s: string) => s
  .replace(/&trade;/g, '™').replace(/&reg;/g, '®').replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
const text = (html: string) => decode(html.replace(/<sup>[\s\S]*?<\/sup>/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()

async function get(path: string) {
  const r = await fetch(BASE + path, {
    headers: { 'Accept-Language': 'es', 'User-Agent': 'SeguimientoHijas/1.0 (app familiar; consultas puntuales)' },
    redirect: 'follow',
  })
  if (!r.ok) throw new Error(`e-lactancia respondió ${r.status}`)
  return r
}

async function suggest(q: string) {
  const r = await get('/megasearch/?query=' + encodeURIComponent(q))
  const rows = await r.json() as { id: number; term: string; nombre: string; nombre_paises?: string }[]
  return rows.slice(0, 15).map((x) => ({ id: x.id, type: x.term, name: x.term === 'marca' ? (x.nombre_paises || x.nombre) : x.nombre }))
}

async function term(id: number, type: string) {
  const r = await get(`/buscar/?term_id=${id}&term_type=${type}`)
  const html = await r.text()
  const h1 = html.match(/<h1 class="term-header([^"]*)"[^>]*>([\s\S]*?)<\/h1>/)
  const level = h1?.[1].match(/risk-level(\d)/)?.[1]
  const comment = html.match(/risk-comment-level\d[^"]*"[^>]*>([\s\S]*?)<\/div>/)?.[1]
  // Párrafos del comentario (sin citas), para un resumen corto.
  const paras = comment ? [...comment.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => text(m[1])).filter(Boolean) : []
  // En marcas comerciales: los componentes y su nivel.
  const components = [...html.matchAll(/<a\s+class="link_r(\d)"\s+href="([^"]+)">([\s\S]*?)<\/a>/g)]
    .map((m) => ({ level: Number(m[1]), name: text(m[3]), url: BASE + m[2] }))
  return {
    name: h1 ? text(h1[2]) : null,
    level: level != null ? Number(level) : null,
    summary: paras.slice(0, 3),
    components,
    url: r.url,
  }
}

Deno.serve(async (req) => {
  const headers = { ...cors(req), 'Content-Type': 'application/json' }
  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  try {
    const body = await req.json().catch(() => ({}))
    if (typeof body.q === 'string' && body.q.trim().length >= 2) {
      return new Response(JSON.stringify(await suggest(body.q.trim().slice(0, 60))), { headers })
    }
    const id = Number(body.id)
    if (Number.isInteger(id) && id > 0 && TYPES.includes(body.type)) {
      return new Response(JSON.stringify(await term(id, body.type)), { headers })
    }
    return new Response(JSON.stringify({ error: 'Petición no válida' }), { status: 400, headers })
  } catch (e) {
    return new Response(JSON.stringify({ error: String((e as Error).message ?? e) }), { status: 502, headers })
  }
})
