import { ReactNode, useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { Mark } from '../ui'

const FOCUSABLE =
  'a[href], button:not(:disabled), [tabindex]:not([tabindex="-1"])'

export default function PublicLayout({
  loggedIn,
  children,
}: {
  loggedIn: boolean
  children: ReactNode
}) {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const menuBtnRef = useRef<HTMLButtonElement>(null)
  const drawerRef = useRef<HTMLDivElement>(null)
  const drawerId = useId()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Tutup menu saat rute berubah dan scroll ke hash bila ada.
  useEffect(() => {
    setMenuOpen(false)
    if (!location.hash) return
    const id = location.hash.slice(1)
    const target = document.getElementById(id)
    if (!target) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
  }, [location.pathname, location.hash])

  // Focus trap, Esc, dan kunci scroll body saat drawer mobile terbuka.
  useEffect(() => {
    if (!menuOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const drawer = drawerRef.current
    const first = drawer?.querySelector<HTMLElement>(FOCUSABLE)
    first?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setMenuOpen(false)
        menuBtnRef.current?.focus()
        return
      }
      if (e.key !== 'Tab' || !drawer) return
      const items = Array.from(drawer.querySelectorAll<HTMLElement>(FOCUSABLE))
      if (!items.length) return
      const a = items[0]
      const b = items[items.length - 1]
      if (e.shiftKey && document.activeElement === a) {
        e.preventDefault()
        b.focus()
      } else if (!e.shiftKey && document.activeElement === b) {
        e.preventDefault()
        a.focus()
      }
    }

    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [menuOpen])

  const closeMenu = () => {
    setMenuOpen(false)
    menuBtnRef.current?.focus()
  }

  return (
    <div className="pub-shell">
      <header className={'pub-header' + (scrolled ? ' is-solid' : '')}>
        <nav className="pub-nav" aria-label="Navigasi publik">
          <Link className="pub-brand" to="/">
            <Mark size={22} />
            <span>Ascent</span>
          </Link>

          <div className="pub-links">
            <Link to="/">Beranda</Link>
            <Link to="/cara-kerja">Cara kerja</Link>
            <Link to="/harga">Harga</Link>
            <Link to="/keamanan">Keamanan</Link>
            <Link to="/faq">FAQ</Link>
          </div>

          <div className="pub-actions">
            {loggedIn ? (
              <Link className="pub-cta" to="/app">
                Buka aplikasi
              </Link>
            ) : (
              <>
                <Link className="pub-login" to="/masuk">
                  Masuk
                </Link>
                <Link className="pub-cta" to="/daftar">
                  Mulai gratis
                </Link>
              </>
            )}
          </div>

          <button
            ref={menuBtnRef}
            type="button"
            className="pub-burger"
            aria-expanded={menuOpen}
            aria-controls={drawerId}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
            <span className="sr-only">{menuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}</span>
          </button>
        </nav>
      </header>

      {menuOpen && (
        <div className="pub-drawer-overlay" onClick={closeMenu}>
          <div
            id={drawerId}
            ref={drawerRef}
            className="pub-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pub-drawer-head">
              <span className="pub-brand">
                <Mark size={20} /> Ascent
              </span>
              <button type="button" className="sheet-close" onClick={closeMenu} aria-label="Tutup menu">
                <X size={20} />
              </button>
            </div>
            <div className="pub-drawer-links">
              <Link to="/" onClick={() => setMenuOpen(false)}>
                Beranda
              </Link>
              <Link to="/cara-kerja" onClick={() => setMenuOpen(false)}>
                Cara kerja
              </Link>
              <Link to="/harga" onClick={() => setMenuOpen(false)}>
                Harga
              </Link>
              <Link to="/keamanan" onClick={() => setMenuOpen(false)}>
                Keamanan
              </Link>
              <Link to="/faq" onClick={() => setMenuOpen(false)}>
                FAQ
              </Link>
              {loggedIn ? (
                <Link className="pub-cta block" to="/app" onClick={() => setMenuOpen(false)}>
                  Buka aplikasi
                </Link>
              ) : (
                <>
                  <Link className="btn secondary block" to="/masuk" onClick={() => setMenuOpen(false)}>
                    Masuk
                  </Link>
                  <Link className="pub-cta block" to="/daftar" onClick={() => setMenuOpen(false)}>
                    Mulai gratis
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <main className="pub-main">{children}</main>

      <footer className="pub-footer">
        <div className="pub-footer-inner">
          <div className="pub-footer-top">
            <div className="pub-footer-brand">
              <span className="pub-brand">
                <Mark size={20} /> Ascent
              </span>
              <p>Pendamping refleksi keuangan pribadi berbasis data dan aksi mingguan terukur.</p>
            </div>
            <div className="pub-footer-links">
              <Link to="/">Beranda</Link>
              <Link to="/cara-kerja">Cara kerja</Link>
              <Link to="/harga">Harga</Link>
              <Link to="/keamanan">Keamanan</Link>
              <Link to="/faq">FAQ</Link>
              {loggedIn ? (
                <Link to="/app">Buka aplikasi</Link>
              ) : (
                <>
                  <Link to="/masuk">Masuk</Link>
                  <Link to="/daftar">Mulai gratis</Link>
                </>
              )}
            </div>
          </div>
          <p className="pub-disclaimer">
            Ascent adalah alat bantu refleksi keuangan pribadi, bukan nasihat keuangan resmi, dan tidak menjanjikan kenaikan pendapatan tertentu.
          </p>
        </div>
      </footer>
    </div>
  )
}
