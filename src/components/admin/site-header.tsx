'use client'

import { ChevronRight, Moon, Search, Sun, Upload } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useSyncExternalStore } from 'react'

import { setTheme, useTheme } from '@/components/admin/admin-theme'
import { useUpload } from '@/components/admin/upload/upload-provider'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'

export function SiteHeader() {
  const { open } = useUpload()
  const router = useRouter()
  const pathname = usePathname()
  const searchRef = useRef<HTMLInputElement>(null)

  // ⌘K / Ctrl+K focuses the search (Figma header hint)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const title =
    [
      ['/admin/profiles', 'Hồ sơ'],
      ['/admin/files', 'Thư viện file'],
      ['/admin/stats', 'Thống kê'],
      ['/admin/users', 'Thành viên'],
      ['/admin/settings', 'Thành viên'],
    ].find(([prefix]) => pathname.includes(prefix))?.[1] ?? 'Tổng quan'

  return (
    <header className='sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/85 pr-4 pl-4 backdrop-blur md:pr-6'>
      <SidebarTrigger className='size-7' />
      <Separator
        orientation='vertical'
        className='mx-1 data-vertical:h-4 data-vertical:self-center'
      />
      <nav
        aria-label='Vị trí'
        className='flex min-w-0 items-center gap-1.5'
      >
        <span className='text-muted-foreground max-sm:hidden'>Quản trị</span>
        <ChevronRight className='size-3.5 text-muted-foreground max-sm:hidden' />
        <h1 className='truncate font-semibold'>{title}</h1>
      </nav>
      <form
        role='search'
        className='relative ml-auto hidden w-72 md:block'
        onSubmit={(e) => {
          e.preventDefault()
          const q = String(new FormData(e.currentTarget).get('q') ?? '').trim()
          router.push(q ? `/admin/profiles?q=${encodeURIComponent(q)}` : '/admin/profiles')
        }}
      >
        <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
        <Input
          ref={searchRef}
          name='q'
          placeholder='Tìm hồ sơ, file…'
          aria-label='Tìm hồ sơ'
          className='h-9 rounded-full bg-card pr-12 pl-9 shadow-none'
        />
        <kbd className='pointer-events-none absolute top-1/2 right-2.5 flex h-5 -translate-y-1/2 items-center rounded-full border bg-muted px-1.5 text-[0.6875rem] font-medium text-muted-foreground'>
          ⌘K
        </kbd>
      </form>
      <ThemeSwitch />
      <Button
        onClick={open}
        size='lg'
        className='rounded-full px-4 shadow-sm'
      >
        <Upload />
        Tải lên
      </Button>
    </header>
  )
}

const prefersDark = () => matchMedia('(prefers-color-scheme: dark)').matches
const onSchemeChange = (cb: () => void) => {
  const mq = matchMedia('(prefers-color-scheme: dark)')
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}

/** Sáng / Tối pill (the user menu still offers "Theo hệ thống"). */
function ThemeSwitch() {
  const theme = useTheme()
  const osDark = useSyncExternalStore(onSchemeChange, prefersDark, () => false)
  const dark = theme === 'dark' || (theme === 'system' && osDark)
  return (
    <div
      role='radiogroup'
      aria-label='Giao diện'
      className='flex h-9 shrink-0 items-center gap-0.5 rounded-full border bg-card p-0.5 ml-auto md:ml-0'
    >
      {(
        [
          ['light', 'Sáng', Sun],
          ['dark', 'Tối', Moon],
        ] as const
      ).map(([value, label, Icon]) => {
        const on = (value === 'dark') === dark
        return (
          <button
            key={value}
            type='button'
            role='radio'
            aria-checked={on}
            aria-label={label}
            title={label}
            onClick={() => setTheme(value)}
            className='flex size-7.5 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground aria-checked:bg-[#002d55] aria-checked:text-white dark:aria-checked:bg-primary dark:aria-checked:text-primary-foreground [&_svg]:size-4'
          >
            <Icon />
          </button>
        )
      })}
    </div>
  )
}
