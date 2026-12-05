import { useEffect } from 'react'

function setMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

/** Mengatur title, meta description, dan tag Open Graph per halaman. */
export function usePageMeta(title: string, description: string, path?: string) {
  useEffect(() => {
    document.title = title
    setMetaTag('name', 'description', description)
    setMetaTag('property', 'og:type', 'website')
    setMetaTag('property', 'og:locale', 'id_ID')
    setMetaTag('property', 'og:site_name', 'Ascent')
    setMetaTag('property', 'og:title', title)
    setMetaTag('property', 'og:description', description)
    const url = typeof window !== 'undefined' ? window.location.origin + (path ?? window.location.pathname) : ''
    if (url) setMetaTag('property', 'og:url', url)
  }, [title, description, path])
}
