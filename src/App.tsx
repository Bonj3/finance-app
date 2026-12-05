import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { BarChart3, House, LogOut, Plus, Stethoscope, Target, X } from 'lucide-react'
import { useIsWideNav } from './breakpoints'
import {
  AiResult,
  Mission,
  Profile,
  SheetName,
  State,
  Store,
  StoreCtx,
  Tab,
  Tx,
  emptyState,
  uid,
} from './lib'
import { AuthUser, deleteAccount, fetchMe, logout } from './auth'
import { reassess } from './engine'
import { usePageMeta } from './meta'
import { Mark } from './ui'
import PublicLayout from './components/PublicLayout'
import Landing from './screens/Landing'
import HowItWorks from './screens/HowItWorks'
import Pricing from './screens/Pricing'
import Security from './screens/Security'
import Faq from './screens/Faq'
import Auth from './screens/Auth'
import NotFound from './screens/NotFound'
import Onboarding from './screens/Onboarding'
import HomeScreen from './screens/Home'
import StatsScreen from './screens/Stats'
import DiagnosisScreen from './screens/Diagnosis'
import MissionsScreen from './screens/Missions'
import ProfileScreen from './screens/Profile'
import DataPrivacyScreen from './screens/DataPrivacy'
import SubscriptionScreen from './screens/Subscription'
import AdminMetricsScreen from './screens/AdminMetrics'
import { AddTxSheet, BudgetSheet, TxListSheet } from './screens/Sheets'
import { planLimits } from './plans'

const NAV: { tab: Tab; label: string; Icon: typeof House }[] = [
  { tab: 'home', label: 'Beranda', Icon: House },
  { tab: 'stats', label: 'Statistik', Icon: BarChart3 },
  { tab: 'diagnosis', label: 'Diagnosis', Icon: Stethoscope },
  { tab: 'missions', label: 'Misi', Icon: Target },
]

async function apiJson<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: T | null; message?: string }> {
  try {
    const res = await fetch(url, {
      credentials: 'include',
      ...init,
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init?.headers ?? {}),
      },
    })
    const data = (await res.json().catch(() => null)) as (T & { message?: string; error?: string }) | null
    return { ok: res.ok, status: res.status, data, message: data?.message }
  } catch {
    return { ok: false, status: 0, data: null, message: 'Tidak bisa terhubung ke server.' }
  }
}

export default function App({ initialUser }: { initialUser?: AuthUser | null } = {}) {
  const [user, setUser] = useState<AuthUser | null>(initialUser ?? null)
  const [checking, setChecking] = useState(initialUser === undefined)
  const navigate = useNavigate()

  useEffect(() => {
    if (initialUser !== undefined) return
    let active = true
    fetchMe().then((u) => {
      if (!active) return
      setUser(u)
      setChecking(false)
    })
    return () => {
      active = false
    }
  }, [initialUser])

  const handleAuth = useCallback(
    (u: AuthUser) => {
      setUser(u)
      navigate('/app', { replace: true })
    },
    [navigate]
  )

  const checkingView = <div className="app"><LoadingView label="SESI KAMU" title="Memeriksa sesi masuk" description="Sebentar, kami sedang menyiapkan halamanmu." /></div>

  return (
    <Routes>
      <Route
        path="/"
        element={
          <PublicLayout loggedIn={!!user}>
            <Landing />
          </PublicLayout>
        }
      />
      <Route
        path="/cara-kerja"
        element={
          <PublicLayout loggedIn={!!user}>
            <HowItWorks />
          </PublicLayout>
        }
      />
      <Route
        path="/harga"
        element={
          <PublicLayout loggedIn={!!user}>
            <Pricing loggedIn={!!user} />
          </PublicLayout>
        }
      />
      <Route
        path="/keamanan"
        element={
          <PublicLayout loggedIn={!!user}>
            <Security />
          </PublicLayout>
        }
      />
      <Route
        path="/faq"
        element={
          <PublicLayout loggedIn={!!user}>
            <Faq />
          </PublicLayout>
        }
      />
      <Route
        path="/masuk"
        element={
          checking ? (
            checkingView
          ) : user ? (
            <Navigate to="/app" replace />
          ) : (
            <Auth mode="login" onAuth={handleAuth} />
          )
        }
      />
      <Route
        path="/daftar"
        element={
          checking ? (
            checkingView
          ) : user ? (
            <Navigate to="/app" replace />
          ) : (
            <Auth mode="register" onAuth={handleAuth} />
          )
        }
      />
      <Route
        path="/app"
        element={
          checking ? (
            checkingView
          ) : !user ? (
            <Navigate to="/masuk" replace />
          ) : (
            <div className="app">
              <Session
                key={user.id}
                email={user.email}
                onLogout={async () => {
                  await logout()
                  setUser(null)
                  navigate('/masuk', { replace: true })
                }}
                onRemove={async () => {
                  const ok = await deleteAccount()
                  if (ok) {
                    setUser(null)
                    navigate('/', { replace: true })
                  }
                }}
              />
            </div>
          )
        }
      />
      <Route
        path="/app/langganan"
        element={
          checking ? (
            checkingView
          ) : !user ? (
            <Navigate to="/masuk" replace />
          ) : (
            <div className="app">
              <Session
                key={user.id}
                email={user.email}
                onLogout={async () => {
                  await logout()
                  setUser(null)
                  navigate('/masuk', { replace: true })
                }}
                onRemove={async () => {
                  const ok = await deleteAccount()
                  if (ok) {
                    setUser(null)
                    navigate('/', { replace: true })
                  }
                }}
              />
            </div>
          )
        }
      />
      <Route path="/admin/metrics" element={checking ? checkingView : !user ? <Navigate to="/masuk" replace /> : <div className="app"><AdminMetricsScreen /></div>} />
      <Route
        path="*"
        element={
          <PublicLayout loggedIn={!!user}>
            <NotFound loggedIn={!!user} />
          </PublicLayout>
        }
      />
    </Routes>
  )
}

function LoadingView({ label, title, description }: { label: string; title: string; description: string }) {
  return (
    <div className="screen auth-loading auth-checking" role="status" aria-live="polite">
      <section className="loading-card">
        <div className="loading-brand"><span className="loading-brand-mark"><Mark size={22} /></span><span>Ascent</span></div>
        <div className="loading-visual" aria-hidden="true"><span className="loading-ring" /><span className="loading-center"><Mark size={32} /></span></div>
        <span className="loading-kicker">{label}</span>
        <h1>{title}</h1>
        <p>{description}</p>
        <div className="loading-dots" aria-hidden="true"><i /><i /><i /></div>
        <span className="sr-only">{title}...</span>
      </section>
    </div>
  )
}

function Session({
  email,
  onLogout,
  onRemove,
}: {
  email: string
  onLogout: () => Promise<void>
  onRemove: () => Promise<void>
}) {
  usePageMeta('Ascent — Aplikasi', 'Kelola arus kas, diagnosis hambatan utama, dan misi mingguanmu di Ascent.', '/app')
  const [s, setS] = useState<State>(emptyState)
  const [loading, setLoading] = useState(true)
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const [syncError, setSyncError] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('home')
  const [sheet, setSheet] = useState<SheetName>(null)
  const wideNav = useIsWideNav()
  const location = useLocation()
  const navigate = useNavigate()
  const isSubscriptionRoute = location.pathname === '/app/langganan'

  const stateRef = useRef(s)
  stateRef.current = s
  const confirmedProfileRef = useRef<{ onboarded: boolean; profile: Profile }>({
    onboarded: emptyState.onboarded,
    profile: emptyState.profile,
  })
  const profileTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const generatingWeekRef = useRef(false)
  const reassessingRef = useRef(false)

  const reloadState = useCallback(async () => {
    setLoading(true)
    setLoadErr(null)
    const res = await apiJson<State>('/api/state')
    if (res.ok && res.data) {
      setS(res.data)
      confirmedProfileRef.current = { onboarded: res.data.onboarded, profile: res.data.profile }
      setSyncError(null)
    } else {
      setLoadErr(res.message || 'Gagal memuat data akunmu dari server.')
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    void reloadState()
    return () => {
      if (profileTimerRef.current) clearTimeout(profileTimerRef.current)
    }
  }, [reloadState])

  // Susun misi minggu ini dari server begitu diagnosis tersedia (juga setelah reassessment).
  useEffect(() => {
    if (loading || loadErr || reassessingRef.current) return
    if (!s.onboarded || !planLimits(s.profile.plan).weeklyMissions || s.week || generatingWeekRef.current) return
    generatingWeekRef.current = true
    apiJson<{ week: State['week'] }>('/api/week/generate', { method: 'POST' })
      .then((res) => {
        if (res.ok && res.data?.week) {
          setS((x) => (x.week ? x : { ...x, week: res.data!.week }))
        }
      })
      .finally(() => {
        generatingWeekRef.current = false
      })
  }, [loading, loadErr, s.onboarded, s.profile.plan, s.week])

  const clearSyncError = useCallback(() => setSyncError(null), [])

  const flushProfile = useCallback(async (onboarded: boolean, profile: Profile): Promise<boolean> => {
    const res = await apiJson<{ onboarded: boolean; profile: Profile; primaryMission?: State['primaryMission'] }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify({ onboarded, profile }),
    })
    if (res.ok && res.data) {
      confirmedProfileRef.current = { onboarded: res.data.onboarded, profile: res.data.profile }
      if (res.data.primaryMission) setS((x) => ({ ...x, primaryMission: res.data!.primaryMission }))
      return true
    }
    const prev = confirmedProfileRef.current
    setS((x) => ({ ...x, onboarded: prev.onboarded, profile: prev.profile }))
    setSyncError(res.message || 'Gagal menyimpan profil ke server. Perubahan dibatalkan.')
    return false
  }, [])

  const saveProfile = useCallback(
    async (patch: Partial<Profile>, opts?: { onboarded?: boolean; immediate?: boolean }): Promise<boolean> => {
      const cur = stateRef.current
      const nextOnboarded = opts?.onboarded ?? cur.onboarded
      const { plan: _ignoredPlan, ...safePatch } = patch
      const nextProfile: Profile = { ...cur.profile, ...safePatch }
      setSyncError(null)
      setS((x) => ({
        ...x,
        onboarded: opts?.onboarded ?? x.onboarded,
        profile: { ...x.profile, ...safePatch },
      }))

      if (profileTimerRef.current) {
        clearTimeout(profileTimerRef.current)
        profileTimerRef.current = null
      }

      if (opts?.immediate) {
        return flushProfile(nextOnboarded, nextProfile)
      }

      return new Promise((resolve) => {
        profileTimerRef.current = setTimeout(async () => {
          profileTimerRef.current = null
          const latest = stateRef.current
          resolve(await flushProfile(latest.onboarded, latest.profile))
        }, 350)
      })
    },
    [flushProfile]
  )

  const addTx = useCallback(async (input: Omit<Tx, 'id'>): Promise<boolean> => {
    const optimisticTx: Tx = { ...input, id: uid() }
    setSyncError(null)
    setS((x) => ({ ...x, txs: [optimisticTx, ...x.txs] }))

    const res = await apiJson<{ transaction: Tx }>('/api/transactions', {
      method: 'POST',
      body: JSON.stringify(optimisticTx),
    })
    if (res.ok && res.data?.transaction) {
      setS((x) => ({
        ...x,
        txs: x.txs.map((t) => (t.id === optimisticTx.id ? res.data!.transaction : t)),
      }))
      return true
    }
    setS((x) => ({ ...x, txs: x.txs.filter((t) => t.id !== optimisticTx.id) }))
    setSyncError(res.message || 'Gagal mencatat transaksi ke server. Perubahan dibatalkan.')
    return false
  }, [])

  const updateTx = useCallback(async (tx: Tx): Promise<boolean> => {
    const prev = stateRef.current.txs.find((t) => t.id === tx.id)
    if (!prev) return false
    setSyncError(null)
    setS((x) => ({ ...x, txs: x.txs.map((t) => (t.id === tx.id ? tx : t)) }))

    const res = await apiJson<{ transaction: Tx }>(`/api/transactions/${tx.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        type: tx.type,
        amount: tx.amount,
        category: tx.category,
        date: tx.date,
        note: tx.note,
      }),
    })
    if (res.ok && res.data?.transaction) {
      setS((x) => ({
        ...x,
        txs: x.txs.map((t) => (t.id === tx.id ? res.data!.transaction : t)),
      }))
      return true
    }
    setS((x) => ({ ...x, txs: x.txs.map((t) => (t.id === tx.id ? prev : t)) }))
    setSyncError(res.message || 'Gagal memperbarui transaksi di server. Perubahan dibatalkan.')
    return false
  }, [])

  const deleteTx = useCallback(async (id: string): Promise<boolean> => {
    const prevList = stateRef.current.txs
    setSyncError(null)
    setS((x) => ({ ...x, txs: x.txs.filter((t) => t.id !== id) }))

    const res = await apiJson(`/api/transactions/${id}`, { method: 'DELETE' })
    if (res.ok) return true

    setS((x) => ({ ...x, txs: prevList }))
    setSyncError(res.message || 'Gagal menghapus transaksi di server. Perubahan dibatalkan.')
    return false
  }, [])

  const patchMission = useCallback(async (id: string, patch: { done?: boolean; result?: Mission['result'] | null; actualAmount?: number }) => {
    const prevWeek = stateRef.current.week
    if (!prevWeek) return
    setSyncError(null)
    setS((x) =>
      x.week
        ? {
            ...x,
            week: {
              ...x.week,
              missions: x.week.missions.map((m) =>
                m.id === id
                  ? {
                      ...m,
                      ...(patch.done !== undefined ? { done: patch.done } : {}),
                      result: patch.result === null ? undefined : patch.result !== undefined ? patch.result : m.result,
                    }
                  : m
              ),
            },
          }
        : x
    )

    const res = await apiJson<{ mission: Mission }>(`/api/missions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    })
    if (res.ok && res.data?.mission) {
      setS((x) =>
        x.week
          ? {
              ...x,
              week: {
                ...x.week,
                missions: x.week.missions.map((m) => (m.id === id ? res.data!.mission : m)),
              },
            }
          : x
      )
      if (patch.done || patch.actualAmount !== undefined) await reloadState()
      return
    }
    setS((x) => ({ ...x, week: prevWeek }))
    setSyncError(res.message || 'Gagal memperbarui misi di server. Perubahan dibatalkan.')
  }, [reloadState])

  const closeWeek = useCallback(async (): Promise<boolean> => {
    const prev = stateRef.current
    if (!prev.week) return false
    reassessingRef.current = true
    setSyncError(null)
    const optimistic = reassess(prev)
    setS(optimistic)

    const res = await apiJson<{ evidence: State['evidence']; history: State['history']; week: State['week']; primaryMission: State['primaryMission'] }>(
      '/api/reassess',
      { method: 'POST' }
    )
    if (res.ok && res.data) {
      setS((x) => ({ ...x, evidence: res.data!.evidence, history: res.data!.history, week: res.data!.week, primaryMission: res.data!.primaryMission }))
      reassessingRef.current = false
      return true
    }
    setS(prev)
    reassessingRef.current = false
    setSyncError(res.message || 'Gagal menutup minggu di server. Perubahan dibatalkan.')
    return false
  }, [])

  const saveAiResult = useCallback(async (ai: AiResult): Promise<boolean> => {
    const prev = stateRef.current
    setSyncError(null)
    setS((x) => ({ ...x, ai, profile: { ...x.profile, aiConsent: true } }))

    const res = await apiJson('/api/ai', {
      method: 'POST',
      body: JSON.stringify(ai),
    })
    if (res.ok) {
      confirmedProfileRef.current = {
        ...confirmedProfileRef.current,
        profile: { ...confirmedProfileRef.current.profile, aiConsent: true },
      }
      return true
    }
    setS((x) => ({ ...x, ai: prev.ai, profile: { ...x.profile, aiConsent: prev.profile.aiConsent } }))
    setSyncError(res.message || 'Gagal menyimpan hasil AI ke server.')
    return false
  }, [])

  const revokeAi = useCallback(async () => {
    const prev = stateRef.current
    setSyncError(null)
    setS((x) => ({ ...x, ai: null, profile: { ...x.profile, aiConsent: false } }))

    const res = await apiJson('/api/ai', { method: 'DELETE' })
    if (res.ok) {
      confirmedProfileRef.current = {
        ...confirmedProfileRef.current,
        profile: { ...confirmedProfileRef.current.profile, aiConsent: false },
      }
      return
    }
    setS((x) => ({ ...x, ai: prev.ai, profile: { ...x.profile, aiConsent: prev.profile.aiConsent } }))
    setSyncError(res.message || 'Gagal mencabut izin AI di server.')
  }, [])

  const resetDemo = useCallback(async () => {
    setSyncError(null)
    const res = await apiJson<State>('/api/state/reset-demo', { method: 'POST' })
    if (res.ok && res.data) {
      setS(res.data)
      confirmedProfileRef.current = { onboarded: res.data.onboarded, profile: res.data.profile }
      return
    }
    setSyncError(res.message || 'Gagal mengembalikan data contoh.')
  }, [])

  const go = useCallback(
    (t: Tab) => {
      setTab(t)
      if (location.pathname !== '/app') navigate('/app')
      window.scrollTo(0, 0)
    },
    [location.pathname, navigate]
  )

  const store: Store = useMemo(
    () => ({
      s,
      open: setSheet,
      go,
      email,
      logout: onLogout,
      removeAccount: onRemove,
      syncError,
      clearSyncError,
      reloadState,
      saveProfile,
      addTx,
      updateTx,
      deleteTx,
      patchMission,
      closeWeek,
      saveAiResult,
      revokeAi,
      resetDemo,
    }),
    [
      s,
      go,
      email,
      onLogout,
      onRemove,
      syncError,
      clearSyncError,
      reloadState,
      saveProfile,
      addTx,
      updateTx,
      deleteTx,
      patchMission,
      closeWeek,
      saveAiResult,
      revokeAi,
      resetDemo,
    ]
  )
  const close = useCallback(() => setSheet(null), [])

  if (loading) {
    return <LoadingView label="DATA AKUN" title="Memuat data keuanganmu" description="Sebentar, kami sedang menyiapkan ringkasan keuanganmu." />
  }

  if (loadErr) {
    return (
      <div className="screen auth-loading">
        <div className="card form">
          <h1 className="card-title">Gagal memuat data</h1>
          <p>{loadErr}</p>
          <div className="two">
            <button className="btn secondary" onClick={onLogout}>
              Keluar
            </button>
            <button className="btn primary" onClick={reloadState}>
              Coba lagi
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <StoreCtx.Provider value={store}>
      {!s.onboarded ? (
        <>
          {syncError && (
            <div className="sync-banner" role="alert">
              <span>{syncError}</span>
              <button type="button" className="sync-close" aria-label="Tutup pesan error" onClick={clearSyncError}>
                <X size={16} />
              </button>
            </div>
          )}
          <Onboarding />
        </>
      ) : (
        <div className="shell-layout">
          <nav className={wideNav ? 'nav nav-side' : 'nav'} aria-label="Navigasi utama">
            {wideNav ? (
              <>
                <div className="nav-brand">
                  <Mark size={30} />
                  <span>Ascent</span>
                </div>
                <button className="nav-add" title="Catat transaksi" onClick={() => setSheet('add')}>
                  <Plus size={20} strokeWidth={2.4} />
                  <span className="nav-add-label">Catat transaksi</span>
                </button>
                <div className="nav-list">
                  {NAV.map((n) => (
                    <NavBtn key={n.tab} {...n} active={!isSubscriptionRoute && tab === n.tab} onClick={() => go(n.tab)} />
                  ))}
                </div>
                <div className="nav-footer">
                  <button
                    className={'nav-account' + (!isSubscriptionRoute && tab === 'profile' ? ' active' : '')}
                    title={s.profile.name || 'Profil'}
                    aria-current={!isSubscriptionRoute && tab === 'profile' ? 'page' : undefined}
                    onClick={() => go('profile')}
                  >
                    <span className="nav-avatar" aria-hidden="true">
                      {(s.profile.name || 'A').trim().charAt(0).toUpperCase()}
                    </span>
                    <span className="nav-account-copy">
                      <span className="nav-account-name">{s.profile.name || 'Profil'}</span>
                      <span className="nav-account-meta">Profil</span>
                    </span>
                  </button>
                  <button className="nav-btn nav-logout" title="Keluar" onClick={() => void onLogout()}>
                    <LogOut size={20} strokeWidth={1.8} />
                    <span>Keluar</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                {NAV.slice(0, 2).map((n) => (
                  <NavBtn key={n.tab} {...n} active={!isSubscriptionRoute && tab === n.tab} onClick={() => go(n.tab)} />
                ))}
                <button className="nav-add" onClick={() => setSheet('add')}>
                  <Plus size={24} strokeWidth={2.4} />
                  <span className="sr-only">Catat transaksi</span>
                </button>
                {NAV.slice(2).map((n) => (
                  <NavBtn key={n.tab} {...n} active={!isSubscriptionRoute && tab === n.tab} onClick={() => go(n.tab)} />
                ))}
              </>
            )}
          </nav>

          <div className="main-col">
            {syncError && (
              <div className="sync-banner" role="alert">
                <span>{syncError}</span>
                <button type="button" className="sync-close" aria-label="Tutup pesan error" onClick={clearSyncError}>
                  <X size={16} />
                </button>
              </div>
            )}

            {isSubscriptionRoute ? (
              <SubscriptionScreen />
            ) : (
              <>
                {tab === 'home' && <HomeScreen />}
                {tab === 'stats' && <StatsScreen />}
                {tab === 'diagnosis' && <DiagnosisScreen />}
                {tab === 'missions' && <MissionsScreen />}
                {tab === 'profile' && <ProfileScreen />}
                {tab === 'privacy' && <DataPrivacyScreen />}
              </>
            )}
          </div>

          {sheet === 'add' && <AddTxSheet onClose={close} />}
          {sheet === 'budget' && <BudgetSheet onClose={close} />}
          {sheet === 'txs' && <TxListSheet onClose={close} />}
        </div>
      )}
    </StoreCtx.Provider>
  )
}

function NavBtn({ tab, label, Icon, active, onClick }: { tab: Tab; label: string; Icon: typeof House; active: boolean; onClick: () => void }) {
  return (
    <button className={'nav-btn' + (active ? ' active' : '')} title={label} aria-current={active ? 'page' : undefined} onClick={onClick}>
      <Icon size={20} strokeWidth={1.8} />
      <span>{label}</span>
    </button>
  )
}
