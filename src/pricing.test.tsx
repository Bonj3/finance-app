import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from './App'
import Pricing from './screens/Pricing'
import { PaywallCard } from './components/PaywallCard'
import { MENTOR_STATUS_LABEL, TEST_MODE_LABEL } from './plans'

describe('Halaman Harga, Paywall, dan Proteksi Route P1b', () => {
  it('merender halaman /harga dengan tiga paket, harga uji, dan label Segera hadir pada fitur Pro yang belum ada', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/harga']}>
        <Pricing />
      </MemoryRouter>
    )
    expect(html).toContain('Ascent Gratis')
    expect(html).toContain('Ascent Plus')
    expect(html).toContain('Ascent Pro')
    expect(html).toContain('25.000')
    expect(html).toContain('59.000')
    expect(html).toContain(TEST_MODE_LABEL)
    expect(html).toContain(MENTOR_STATUS_LABEL)
    expect(html).toContain('Laporan bulanan')
    expect(html).toContain('Simulasi &quot;bagaimana jika&quot;')
    expect(html).toContain('Sesi mentor')
    expect(html).toContain('href="/daftar"')
  })

  it('mengarahkan tombol /harga ke /app/langganan ketika pengguna sudah masuk', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/harga']}>
        <Pricing loggedIn />
      </MemoryRouter>
    )
    expect(html).toContain('href="/app/langganan"')
  })

  it('mengarahkan PaywallCard tombol Lihat paket ke /app/langganan', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PaywallCard title="Pendamping AI tersedia di Plus dan Pro" detail="1 dari 1 diagnosis bulan ini terpakai" feature="ai" />
      </MemoryRouter>
    )
    expect(html).toContain('Lihat paket')
    expect(html).toContain('href="/app/langganan"')
  })

  it('menautkan /harga di PublicLayout dan melindungi /app/langganan saat belum login', () => {
    const publicHtml = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/harga']}>
        <App initialUser={null} />
      </MemoryRouter>
    )
    expect(publicHtml).toContain('href="/harga"')
    expect(publicHtml).toContain('Ascent Pro')

    const guardedHtml = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/app/langganan']}>
        <App initialUser={null} />
      </MemoryRouter>
    )
    expect(guardedHtml).not.toContain('Langganan &amp; paket')
    expect(guardedHtml).not.toContain('Aktifkan (mode uji)')
  })
})
