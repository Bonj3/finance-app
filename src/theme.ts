// Tema tampilan: bawaan terang; ikut sistem atau gelap hanya bila pengguna memilih. Disimpan per perangkat, bukan per akun.
export type Theme = 'system' | 'light' | 'dark'

const KEY = 'ascent:theme'
const mq = window.matchMedia('(prefers-color-scheme: dark)')

export function getTheme(): Theme {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' || v === 'system' ? v : 'light'
  } catch {
    return 'light'
  }
}

export function applyTheme(t: Theme = getTheme()) {
  const dark = t === 'dark' || (t === 'system' && mq.matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b1224' : '#eaf2ff')
}

export function setTheme(t: Theme) {
  try {
    localStorage.setItem(KEY, t)
  } catch {
    // penyimpanan diblokir: tema tetap berlaku untuk sesi ini
  }
  applyTheme(t)
}

mq.addEventListener('change', () => {
  if (getTheme() === 'system') applyTheme('system')
})
