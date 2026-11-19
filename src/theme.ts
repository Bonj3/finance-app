// Tema tampilan: ikut sistem, terang, atau gelap. Disimpan per perangkat, bukan per akun.
export type Theme = 'system' | 'light' | 'dark'

const KEY = 'ascent:theme'
const mq = window.matchMedia('(prefers-color-scheme: dark)')

export function getTheme(): Theme {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

export function applyTheme(t: Theme = getTheme()) {
  const dark = t === 'dark' || (t === 'system' && mq.matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0f120f' : '#c9d5c0')
}

export function setTheme(t: Theme) {
  try {
    if (t === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, t)
  } catch {
    // penyimpanan diblokir: tema tetap berlaku untuk sesi ini
  }
  applyTheme(t)
}

mq.addEventListener('change', () => applyTheme())
