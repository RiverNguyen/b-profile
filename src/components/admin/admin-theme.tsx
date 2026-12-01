'use client'

import { Toaster } from '@yusufceng1z/ding-react'
import { useServerInsertedHTML } from 'next/navigation'
import { useEffect, useRef, useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark' | 'system'
const KEY = 'admin-theme'
const listeners = new Set<() => void>()

const read = (): Theme => {
  try {
    const t = localStorage.getItem(KEY)
    return t === 'dark' || t === 'system' ? t : 'light'
  } catch {
    return 'light'
  }
}
const isDark = (t: Theme) =>
  t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)

/** Runs before paint, so a dark admin never flashes light. */
const THEME_SCRIPT = `try{var t=localStorage.getItem('${KEY}');if(t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`

export function setTheme(t: Theme) {
  try {
    localStorage.setItem(KEY, t)
  } catch {
    // storage blocked: the choice lasts for this page only
  }
  document.documentElement.classList.toggle('dark', isDark(t))
  listeners.forEach((l) => l())
}

export function useTheme() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    read,
    () => 'light' as Theme,
  )
}

/** Mounted by the admin layout: follows the OS for "system", drops `dark` when leaving the admin, renders the toaster. */
export function AdminTheme() {
  const theme = useTheme()
  const inserted = useRef(false)
  // injected into the HTML stream, outside the React tree: never re-rendered on the client
  useServerInsertedHTML(() => {
    if (inserted.current) return null
    inserted.current = true
    return <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
  })
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const sync = () => document.documentElement.classList.toggle('dark', isDark(theme))
    sync()
    mq.addEventListener('change', sync)
    return () => {
      mq.removeEventListener('change', sync)
      document.documentElement.classList.remove('dark')
    }
  }, [theme])
  // the admin toaster follows the admin's own light/dark choice
  return (
    <Toaster
      position='bottom-right'
      theme={theme}
      labels={{ region: 'Thông báo', dismiss: 'Đóng thông báo' }}
    />
  )
}
