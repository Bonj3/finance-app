import { useEffect, useState } from 'react'

/** Satu sumber breakpoint aplikasi (harus selaras dengan @media di src/styles.css). */
export const BREAKPOINTS = {
  tablet: 768,
  laptop: 1100,
  containerMax: 1200,
} as const

export function useIsWideNav() {
  const query = `(min-width: ${BREAKPOINTS.tablet}px)`
  const [wide, setWide] = useState(() => (typeof window !== 'undefined' ? window.matchMedia(query).matches : false))

  useEffect(() => {
    const mq = window.matchMedia(query)
    const onChange = () => setWide(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [query])

  return wide
}
