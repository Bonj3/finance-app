import { useCallback, useEffect, useMemo, useState } from 'react'
import { BarChart3, House, Plus, Stethoscope, Target } from 'lucide-react'
import { SheetName, State, Store, StoreCtx, Tab, loadState, saveState } from './lib'
import { currentEmail, deleteAccount, logout, seedDemo } from './auth'
import { computeMetrics, detectBottlenecks, generateWeek } from './engine'
import { currentHypotheses } from './ai'
import Auth from './screens/Auth'
import Onboarding from './screens/Onboarding'
import HomeScreen from './screens/Home'
import StatsScreen from './screens/Stats'
import DiagnosisScreen from './screens/Diagnosis'
import MissionsScreen from './screens/Missions'
import ProfileScreen from './screens/Profile'
import { AddTxSheet, BudgetSheet, PlusSheet, TxListSheet } from './screens/Sheets'

const NAV: { tab: Tab; label: string; Icon: typeof House }[] = [
  { tab: 'home', label: 'Beranda', Icon: House },
  { tab: 'stats', label: 'Statistik', Icon: BarChart3 },
  { tab: 'diagnosis', label: 'Diagnosis', Icon: Stethoscope },
  { tab: 'missions', label: 'Misi', Icon: Target },
]

export default function App() {
  const [email, setEmail] = useState<string | null>(() => {
    seedDemo()
    return currentEmail()
  })
  return (
    <div className="app">
      {email ? (
        <Session
          key={email}
          email={email}
          onLogout={() => {
            logout()
            setEmail(null)
          }}
          onRemove={() => {
            deleteAccount(email)
            seedDemo()
            setEmail(null)
          }}
        />
      ) : (
        <Auth onAuth={setEmail} />
      )}
    </div>
  )
}

function Session({ email, onLogout, onRemove }: { email: string; onLogout: () => void; onRemove: () => void }) {
  const [s, setS] = useState<State>(() => loadState(email))
  const [tab, setTab] = useState<Tab>('home')
  const [sheet, setSheet] = useState<SheetName>(null)

  useEffect(() => saveState(email, s), [email, s])

  // Susun misi minggu ini begitu diagnosis tersedia (juga setelah reassessment).
  useEffect(() => {
    if (!s.onboarded || s.profile.plan !== 'plus' || s.week) return
    const m = computeMetrics(s)
    const { hyps } = currentHypotheses(s, m, detectBottlenecks(m)[0])
    if (hyps.length) setS((x) => (x.week ? x : { ...x, week: generateWeek(x, hyps, m) }))
  }, [s])

  const go = useCallback((t: Tab) => {
    setTab(t)
    window.scrollTo(0, 0)
  }, [])
  const store: Store = useMemo(
    () => ({ s, set: setS, open: setSheet, go, email, logout: onLogout, removeAccount: onRemove }),
    [s, go, email, onLogout, onRemove]
  )
  const close = useCallback(() => setSheet(null), [])

  return (
    <StoreCtx.Provider value={store}>
      {!s.onboarded ? (
        <Onboarding />
      ) : (
        <>
          {tab === 'home' && <HomeScreen />}
          {tab === 'stats' && <StatsScreen />}
          {tab === 'diagnosis' && <DiagnosisScreen />}
          {tab === 'missions' && <MissionsScreen />}
          {tab === 'profile' && <ProfileScreen />}

          <nav className="nav" aria-label="Navigasi utama">
            {NAV.slice(0, 2).map((n) => (
              <NavBtn key={n.tab} {...n} active={tab === n.tab} onClick={() => go(n.tab)} />
            ))}
            <button className="nav-add" aria-label="Catat transaksi" onClick={() => setSheet('add')}>
              <Plus size={24} strokeWidth={2.4} />
            </button>
            {NAV.slice(2).map((n) => (
              <NavBtn key={n.tab} {...n} active={tab === n.tab} onClick={() => go(n.tab)} />
            ))}
          </nav>

          {sheet === 'add' && <AddTxSheet onClose={close} />}
          {sheet === 'budget' && <BudgetSheet onClose={close} />}
          {sheet === 'txs' && <TxListSheet onClose={close} />}
          {sheet === 'plus' && <PlusSheet onClose={close} />}
        </>
      )}
    </StoreCtx.Provider>
  )
}

function NavBtn({ label, Icon, active, onClick }: { label: string; Icon: typeof House; active: boolean; onClick: () => void }) {
  return (
    <button className={'nav-btn' + (active ? ' active' : '')} aria-current={active ? 'page' : undefined} onClick={onClick}>
      <Icon size={20} strokeWidth={1.8} />
      <span>{label}</span>
    </button>
  )
}
