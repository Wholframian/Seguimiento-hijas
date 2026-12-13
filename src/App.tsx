import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { CalendarDays, ChartLine, HandHeart, House, Settings as SettingsIcon } from 'lucide-react'
import { api, type Membership, type User } from './api'
import { Login, Setup } from './Auth'
import type { Child } from './types'
import { ageText } from './util'
import { Lactancia } from './Lactancia'
import { ChildEditor, Charts, History, Settings, Today, type Ctx } from './views'

type Tab = 'today' | 'history' | 'charts' | 'lactancia' | 'settings'
const TABS: { id: Tab; icon: ReactNode; label: string }[] = [
  { id: 'today', icon: <House />, label: 'Hoy' },
  { id: 'history', icon: <CalendarDays />, label: 'Historial' },
  { id: 'charts', icon: <ChartLine />, label: 'Gráficas' },
  { id: 'lactancia', icon: <HandHeart />, label: 'Lactancia' },
  { id: 'settings', icon: <SettingsIcon />, label: 'Ajustes' },
]

const store = {
  get: (k: string) => { try { return localStorage.getItem(k) } catch { return null } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* vacío */ } },
}

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [m, setM] = useState<Membership | null | undefined>(undefined)
  const [kids, setKids] = useState<Child[]>([])
  const [childId, setChildId] = useState<string | null>(store.get('child'))
  const [tab, setTabState] = useState<Tab>('today')
  const [dir, setDir] = useState<'left' | 'right'>('right')
  const setTab = (t: Tab) => {
    const a = TABS.findIndex((x) => x.id === tab), b = TABS.findIndex((x) => x.id === t)
    setDir(b >= a ? 'right' : 'left')
    setTabState(t)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const [version, setVersion] = useState(0)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    api.getUser().then(setUser)
    return api.onAuthChange(setUser)
  }, [])

  const loadMembership = useCallback(() => {
    setM(undefined)
    api.getMembership().then(setM).catch((x) => { setErr(x.message); setM(null) })
  }, [])
  useEffect(() => { if (user) loadMembership(); else setM(undefined) }, [user?.id])

  const refresh = useCallback(() => setVersion((v) => v + 1), [])
  useEffect(() => {
    if (!m) return
    api.listChildren(m.household.id).then(setKids).catch((x) => setErr(x.message))
  }, [m?.household.id, version])
  useEffect(() => { if (m) return api.subscribe(m.household.id, refresh) }, [m?.household.id])

  if (user === undefined) return <div className="center-page muted">Cargando…</div>
  if (!user) return <Login />
  if (m === undefined) return <div className="center-page muted">Cargando…</div>
  if (!m) return <Setup onDone={loadMembership} />

  const child = kids.find((k) => k.id === childId) ?? kids[0]
  const pick = (id: string) => { setChildId(id); store.set('child', id) }

  if (!kids.length) {
    return (
      <div className="center-page">
        <div className="card auth">
          <h1>Añade a tu primera hija</h1>
          <p className="muted">Podrás añadir más desde Ajustes.</p>
          <ChildEditor hid={m.household.id} onDone={refresh} />
        </div>
      </div>
    )
  }

  const ctx: Ctx = { m, child, version, refresh }

  return (
    <div className="app" style={{ ['--accent' as any]: child.color }}>
      <header className="top">
        <div className="top-row">
          <h1 className="top-title">{TABS.find((t) => t.id === tab)!.label}</h1>
          <span className="top-date">{new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
        </div>
        <div className="kids">
          {kids.map((k) => (
            <button key={k.id} className={k.id === child.id ? 'kid on' : 'kid'} style={{ ['--c' as any]: k.color }} onClick={() => pick(k.id)}>
              <span className="avatar">{k.name.charAt(0)}</span>
              <span><b>{k.name}</b>{k.birth_date && <small>{ageText(k.birth_date)}</small>}</span>
            </button>
          ))}
        </div>
      </header>
      {err && <p className="error" onClick={() => setErr(null)}>{err}</p>}
      <main key={`${tab}-${child.id}`} className={`tab-enter ${dir}`}>
        {tab === 'today' && <Today ctx={ctx} />}
        {tab === 'history' && <History ctx={ctx} />}
        {tab === 'charts' && <Charts ctx={ctx} />}
        {tab === 'lactancia' && <Lactancia ctx={ctx} />}
        {tab === 'settings' && <Settings m={m} kids={kids} refresh={refresh} />}
      </main>
      <nav className="tabs" style={{ ['--k' as any]: TABS.findIndex((t) => t.id === tab), ['--n' as any]: TABS.length }}>
        <div className="tabs-in">
        <span className="tab-ind" />
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            <span>{t.icon}</span>{t.label}
          </button>
        ))}
        </div>
      </nav>
    </div>
  )
}
